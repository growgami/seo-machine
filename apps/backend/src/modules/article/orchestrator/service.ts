import type {
  KeywordResearchResult,
  KeywordTarget,
} from "../0-keyword-research/model";
import type { AssessmentComparison } from "../5-assessment/model";
import type { PipelineConfig, PipelineState } from "./model";
import { buildStepUpdate } from "@seo-machine/ws/features/article";
import * as Sentry from "@sentry/bun";

import { track } from "../../../analytics";
import { sanitizeForExport, traceStep } from "../../../lib/langfuse";
import { KeywordResearchService } from "../0-keyword-research/service";
import { ArticlePlannerService } from "../1-planner/service";
import { ArticleResearcherService } from "../2-researcher/service";
import { ArticleWritingPlanService } from "../3-writing-plan/service";
import { ArticleWriterService } from "../4-article-writer/service";
import { ArticleAssessmentService } from "../5-assessment/service";
import { ArticleFactCheckerService } from "../6-fact-checker/service";
import { GoogleDocsExportService } from "../7-google-docs/service";
import { ContentfulPublisherService } from "../7-publisher/service";
import { ArticleWS } from "../connections";
import { ArticleRepository, type WorkflowMetadataDto } from "../db";
import { runAllGuardrails } from "../guardrails";
import { DEFAULT_PIPELINE_CONFIG } from "./model";

const QUALITY_GATE_THRESHOLD = 0.6; // configurable: minimum passing score percentage

const STEP_NAMES: Record<number, string> = {
  1: "planner",
  2: "researcher",
  3: "writing-plan",
  4: "article-writer",
  5: "assessment",
  6: "fact-checker",
  7: "publisher",
};

const runningPipelines = new Map<
  string,
  { controller: AbortController; resolver?: (value: unknown) => void }
>();

// In-memory guard against concurrent approvals (atomic within a single process)
const approvingPipelines = new Set<string>();

export interface CreatePipelineInput {
  topic: string;
  workflowId: string;
  pipelineId?: string;
  config?: Partial<PipelineConfig>;
  metadata?: Partial<WorkflowMetadataDto>;
}

export interface PipelineApprovalInput {
  step: number;
  target?: KeywordTarget;
  metadata?: Partial<WorkflowMetadataDto>;
}

export const PipelineOrchestrator = {
  createPipeline,
  start,
  approve,
  cancel,
  getState,
  isRunning: (workflowId: string) => runningPipelines.has(workflowId),
};

async function createPipeline({
  topic,
  workflowId,
  pipelineId = workflowId,
  config = {},
  metadata,
}: CreatePipelineInput): Promise<PipelineState> {
  const fullConfig = { ...DEFAULT_PIPELINE_CONFIG, ...config };

  // Merge studio config into metadata if available
  try {
    const { studioService } = await import("../studio/service");
    const studioConfig = await studioService.getConfig(workflowId);
    if (studioConfig) {
      const { WORD_COUNT_TARGETS } = await import("../studio/types");
      const targetLength =
        studioConfig.targetLength as keyof typeof WORD_COUNT_TARGETS;
      const wordCount = WORD_COUNT_TARGETS[targetLength];
      metadata = {
        ...metadata,
        articleType: studioConfig.articleType as string,
        targetLength: studioConfig.targetLength as string,
        tone: studioConfig.tone as string,
        targetAudience: studioConfig.targetAudience as string | undefined,
        ...(wordCount ? { wordCount } : {}),
      };

      // Inject studio config as a global context file for LLM steps
      const { ContextRepository } = await import("../context");
      const configPrompt = [
        `Article Type: ${studioConfig.articleType}`,
        `Target Length: ${studioConfig.targetLength} (${wordCount?.min ?? "?"}-${wordCount?.max ?? "?"} words)`,
        `Tone: ${studioConfig.tone}`,
        studioConfig.targetAudience
          ? `Target Audience: ${studioConfig.targetAudience}`
          : null,
        studioConfig.brandVoice
          ? `Brand Voice: ${studioConfig.brandVoice}`
          : null,
      ]
        .filter(Boolean)
        .join("\n");
      await ContextRepository.set(workflowId, {
        id: "studio-config",
        name: "Article Configuration",
        content: configPrompt,
        scope: "global",
        isDefault: true,
      });
    }
  } catch (e) {
    console.warn("[Pipeline] Studio config load failed:", (e as Error).message);
  }

  const keywordResearch = await Promise.race([
    KeywordResearchService.run(topic),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("Keyword research timed out after 120s")),
        120_000,
      ),
    ),
  ]);

  const state: PipelineState = {
    pipelineId,
    config: fullConfig,
    status: "paused",
    currentStep: 0,
    workflowId,
    results: {
      keywordResearch,
      metadataOverrides: metadata ?? {},
    },
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await saveState(pipelineId, state);

  ArticleWS.broadcastEvent(
    workflowId,
    buildStepUpdate(
      workflowId,
      "0",
      "pending",
      "Keyword research complete. Select a target to continue.",
      {
        targetCount: keywordResearch.targets.length,
      },
    ),
  );

  return state;
}

async function start(
  pipelineId: string,
  workflowId: string,
  config: Partial<PipelineConfig> = {},
  metadata?: WorkflowMetadataDto,
): Promise<void> {
  if (runningPipelines.has(pipelineId)) {
    throw new Error(
      `Pipeline ${pipelineId} is already running. Cancel it first.`,
    );
  }

  const existingState = await getState(pipelineId);
  const fullConfig = {
    ...DEFAULT_PIPELINE_CONFIG,
    ...existingState?.config,
    ...config,
  };
  const controller = new AbortController();
  runningPipelines.set(pipelineId, { controller });

  const state: PipelineState = existingState ?? {
    pipelineId,
    config: fullConfig,
    status: "running",
    currentStep: fullConfig.startStep,
    workflowId,
    results: {},
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  state.config = fullConfig;
  state.status = "running";
  state.updatedAt = new Date().toISOString();
  await saveState(pipelineId, state);

  const pipelineStartTime = performance.now();
  track("pipeline.started", {
    workflowId,
    pipelineId,
    startStep: fullConfig.startStep,
  });

  try {
    if (metadata) {
      await ArticleRepository.setMetadata(
        workflowId,
        metadata as unknown as Parameters<
          typeof ArticleRepository.setMetadata
        >[1],
      );
    }

    for (let step = fullConfig.startStep; step <= 7; step++) {
      if (controller.signal.aborted) throw new Error("Pipeline cancelled");
      if (step === 0) continue;

      state.currentStep = step;
      state.updatedAt = new Date().toISOString();
      await saveState(pipelineId, state);

      const stepStart = performance.now();
      await runStep(workflowId, step, controller.signal, metadata, pipelineId);
      const stepDurationMs = Math.floor(performance.now() - stepStart);

      traceStep({
        workflowId,
        pipelineId,
        step,
        stepName: STEP_NAMES[step] ?? `step-${step}`,
        durationMs: stepDurationMs,
        success: true,
      });
      track("pipeline.step.completed", {
        workflowId,
        pipelineId,
        step,
        stepName: STEP_NAMES[step],
        durationMs: stepDurationMs,
      });

      if (step === 5) {
        const assessmentData = await ArticleRepository.getStepData<{
          data?: { comparison?: AssessmentComparison };
        }>(workflowId, 5);
        const comparison = assessmentData?.data?.comparison;
        if (comparison && comparison.winnerMaxScore > 0) {
          const pct = comparison.winnerScore / comparison.winnerMaxScore;
          if (pct < QUALITY_GATE_THRESHOLD) {
            const pctStr = (pct * 100).toFixed(1);
            console.warn(
              `[Pipeline] Quality gate: winner score ${comparison.winnerScore}/${comparison.winnerMaxScore} (${pctStr}%) is below threshold ${QUALITY_GATE_THRESHOLD * 100}%. Proceeding with warning.`,
            );
            ArticleWS.broadcastEvent(
              workflowId,
              buildStepUpdate(
                workflowId,
                "5",
                "pending",
                `Article quality score ${pctStr}% is below the ${QUALITY_GATE_THRESHOLD * 100}% threshold. Review recommended before publishing.`,
                {
                  score: comparison.winnerScore,
                  maxScore: comparison.winnerMaxScore,
                  pct,
                },
              ),
            );
          }
        }
      }

      if (fullConfig.approvalGates.includes(step) && step < 7) {
        state.status = "paused";
        state.currentStep = step;
        state.updatedAt = new Date().toISOString();
        await saveState(pipelineId, state);

        ArticleWS.broadcastEvent(
          workflowId,
          buildStepUpdate(
            workflowId,
            String(step),
            "pending",
            step === 6
              ? "Final review ready. Approve to publish."
              : "Waiting for approval",
          ),
        );

        await waitForApproval(pipelineId);

        if (controller.signal.aborted) throw new Error("Pipeline cancelled");
        state.status = "running";
        state.updatedAt = new Date().toISOString();
        await saveState(pipelineId, state);
      }
    }

    state.status = "complete";
    state.updatedAt = new Date().toISOString();
    await saveState(pipelineId, state);

    const totalMs = Math.floor(performance.now() - pipelineStartTime);
    track("pipeline.completed", {
      workflowId,
      pipelineId,
      durationMs: totalMs,
    });
  } catch (error) {
    if ((error as Error).message === "Pipeline cancelled") {
      state.status = "cancelled";
    } else {
      state.status = "error";
      state.results.error = (error as Error).message;
    }
    state.updatedAt = new Date().toISOString();
    const totalMs = Math.floor(performance.now() - pipelineStartTime);
    track("pipeline.error", {
      workflowId,
      pipelineId,
      durationMs: totalMs,
      error: sanitizeForExport((error as Error).message),
      status: state.status,
    });
    try {
      await saveState(pipelineId, state);
    } catch (saveErr) {
      console.error(
        `[Pipeline] saveState failed in catch: ${(saveErr as Error).message}`,
      );
    }
  } finally {
    runningPipelines.delete(pipelineId);
  }
}

async function approve(
  pipelineId: string,
  data?: PipelineApprovalInput,
): Promise<boolean> {
  const state = await getState(pipelineId);
  if (!state?.workflowId) return false;

  if (state.currentStep === 0 && state.status === "paused") {
    // In-memory guard: reject if another approval is already in progress
    if (approvingPipelines.has(pipelineId)) return false;
    approvingPipelines.add(pipelineId);

    try {
      await saveState(pipelineId, { ...state, status: "running" });

      const keywordResearch = state.results.keywordResearch as
        | KeywordResearchResult
        | undefined;
      // Auto-select the target from the highest-opportunity cluster when none is explicitly provided.
      // Clusters are sorted by opportunity descending (see 0-keyword-research/service.ts:78),
      // so clusters[0] is always the best one.
      const autoTarget = (() => {
        if (!keywordResearch) return undefined;
        const topCluster = keywordResearch.clusters[0]?.name;
        return (
          keywordResearch.targets.find((t) => t.cluster === topCluster) ??
          keywordResearch.targets[0]
        );
      })();
      const selectedTarget = data?.target ?? autoTarget ?? undefined;

      if (!keywordResearch || !selectedTarget) {
        throw new Error("Keyword approval requires a selected target");
      }

      const metadataOverrides =
        (state.results.metadataOverrides as Partial<WorkflowMetadataDto>) ?? {};
      const mergedMetadata = buildWorkflowMetadata(
        keywordResearch,
        selectedTarget,
        metadataOverrides,
        data?.metadata,
        state.config.publishTarget,
      );

      state.keywordTargetId = selectedTarget.slug;
      state.results.selectedTarget = selectedTarget;
      state.updatedAt = new Date().toISOString();
      await saveState(pipelineId, state);

      // Guard against double-start: check runningPipelines before fire-and-forget
      if (runningPipelines.has(pipelineId)) {
        return true; // already running from a concurrent approval
      }

      start(
        pipelineId,
        state.workflowId,
        {
          ...state.config,
          startStep: 1,
          approvalGates: state.config.approvalGates.filter(
            (step) => step !== 0,
          ),
        },
        mergedMetadata,
      ).catch(async (err) => {
        console.error("[Pipeline] start failed after approval:", err);
        Sentry.captureException(err, { extra: { pipelineId } });
        const currentState = await getState(pipelineId).catch(() => null);
        if (currentState) {
          await saveState(pipelineId, {
            ...currentState,
            status: "error",
            results: {
              ...currentState.results,
              error: String(err),
            },
          }).catch(() => {}); // prevent unhandled rejection if Redis is down
        }
      });
      return true;
    } finally {
      approvingPipelines.delete(pipelineId);
    }
  }

  const entry = runningPipelines.get(pipelineId);
  if (entry?.resolver) {
    if (state.currentStep === 6) {
      state.results.finalReviewApprovedAt = new Date().toISOString();
      state.updatedAt = new Date().toISOString();
      await saveState(pipelineId, state);
    }
    entry.resolver(data);
    entry.resolver = undefined;
    return true;
  }

  // Recovery: pipeline is paused in Redis but not in runningPipelines (server restarted)
  if (state.status === "paused" && !entry) {
    console.warn(
      `[Pipeline] Recovering stuck pipeline ${pipelineId} (paused in Redis, not in memory). Restarting from step ${state.currentStep + 1}.`,
    );
    start(
      pipelineId,
      state.workflowId,
      { ...state.config, startStep: state.currentStep + 1 },
      undefined,
    ).catch(async (err) => {
      console.error("[Pipeline] Recovery start failed:", err);
      const { captureException } = await import("@sentry/bun");
      captureException(err, { extra: { pipelineId, recovery: true } });
    });
    return true;
  }

  return false;
}

async function cancel(pipelineId: string): Promise<boolean> {
  const entry = runningPipelines.get(pipelineId);
  if (entry) {
    // Abort synchronously first — before any async work
    entry.controller.abort();

    // Then persist cancelled status to Redis
    try {
      const state = await getState(pipelineId);
      if (state) {
        state.status = "cancelled";
        state.updatedAt = new Date().toISOString();
        await saveState(pipelineId, state);
      }
    } catch (e) {
      console.error(
        `[Pipeline] cancel state persistence failed: ${(e as Error).message}`,
      );
    }
    return true;
  }
  return false;
}

async function getState(pipelineId: string): Promise<PipelineState | null> {
  const { redis } = await import("bun");
  const data = await redis.get(PIPELINE_KEY(pipelineId));
  if (!data) return null;
  return JSON.parse(data as string) as PipelineState;
}

const APPROVAL_TIMEOUT_MS = 48 * 60 * 60 * 1000; // 48 hours

async function waitForApproval(pipelineId: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const entry = runningPipelines.get(pipelineId);
    if (!entry) return reject(new Error("Pipeline not found"));
    if (entry.controller.signal.aborted)
      return reject(new Error("Pipeline cancelled"));

    const timeoutId = setTimeout(() => {
      reject(
        new Error(
          `Approval timeout: pipeline ${pipelineId} waited ${APPROVAL_TIMEOUT_MS}ms`,
        ),
      );
    }, APPROVAL_TIMEOUT_MS);

    entry.resolver = (value: unknown) => {
      clearTimeout(timeoutId);
      resolve(value);
    };
    entry.controller.signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timeoutId);
        reject(new Error("Pipeline cancelled"));
      },
      { once: true },
    );
    if (entry.controller.signal.aborted) {
      clearTimeout(timeoutId);
      return reject(new Error("Pipeline cancelled"));
    }
  });
}

export function buildWorkflowMetadata(
  keywordResearch: KeywordResearchResult,
  target: KeywordTarget,
  baseMetadata: Partial<WorkflowMetadataDto> = {},
  approvalMetadata: Partial<WorkflowMetadataDto> = {},
  publishTarget: PipelineConfig["publishTarget"] = "contentful",
): WorkflowMetadataDto {
  const merged = { ...baseMetadata, ...approvalMetadata };
  const contentGapSummary = target.contentGaps.slice(0, 3).join(", ");
  const topic = merged.topic ?? keywordResearch.topic;

  return {
    title: merged.title ?? target.suggestedTitle,
    topic,
    keywords:
      merged.keywords ??
      [target.keyword, ...target.relatedKeywords].filter(Boolean).join(", "),
    description:
      merged.description ??
      `Targeting ${target.keyword} for ${target.intent} intent. Address gaps in ${contentGapSummary || target.cluster}.`,
    tags: merged.tags ?? [target.cluster, "learn"].join(", "),
    wordCount: merged.wordCount ?? { min: 1500, max: 2000 },
    articleStructure: merged.articleStructure,
    publishTarget: merged.publishTarget ?? publishTarget,
    keywordTargetId: merged.keywordTargetId ?? target.slug,
    selectedKeywordTarget: merged.selectedKeywordTarget ?? {
      keyword: target.keyword,
      clusterId: target.cluster,
      opportunity: keywordResearch.clusters.find(
        (cluster) => cluster.name === target.cluster,
      )?.opportunity,
      rationale: target.contentGaps.join(", "),
      suggestedTitle: target.suggestedTitle,
    },
    stylePreset: merged.stylePreset ?? "default",
    userId: merged.userId,
    articleType: merged.articleType,
    targetLength: merged.targetLength,
    tone: merged.tone,
    targetAudience: merged.targetAudience,
  };
}

async function runStep(
  workflowId: string,
  step: number,
  signal: AbortSignal,
  metadata?: WorkflowMetadataDto,
  pipelineId = workflowId,
): Promise<void> {
  switch (step) {
    case 1:
      await ArticlePlannerService.run(workflowId, {
        metadata: metadata as Parameters<
          typeof ArticlePlannerService.run
        >[1] extends { metadata?: infer M }
          ? M
          : never,
        abortSignal: signal,
      });
      break;
    case 2:
      await ArticleResearcherService.run(workflowId, { abortSignal: signal });
      break;
    case 3:
      await ArticleWritingPlanService.run(workflowId, { abortSignal: signal });
      break;
    case 4:
      await ArticleWriterService.run(workflowId, {
        userId: metadata?.userId,
        abortSignal: signal,
      });
      break;
    case 5:
      await ArticleAssessmentService.run(workflowId, { abortSignal: signal });
      break;
    case 6:
      await ArticleFactCheckerService.run(workflowId, { abortSignal: signal });
      break;
    case 7: {
      const step6Data = await ArticleRepository.getStepData(workflowId, 6);
      const articleMarkdown = (
        (step6Data as Record<string, unknown>)?.data as Record<string, unknown>
      )?.articleContent as string | undefined;
      if (articleMarkdown) {
        const guardrailResult = runAllGuardrails(articleMarkdown);
        if (!guardrailResult.passed) {
          console.warn("[Pipeline] Guardrails failed:", guardrailResult.issues);
        }
      }

      const { injectCharts } = await import("../7-publisher/image-injector");

      const content = articleMarkdown;

      if (content) {
        const meta = await ArticleRepository.getMetadata(workflowId).catch(
          () => null,
        );
        const broadcast = (msg: string) => {
          ArticleWS.broadcastEvent(
            workflowId,
            buildStepUpdate(workflowId, String(step), "running", msg),
          );
        };

        // Inject data charts (SVG, fast) — image generation is handled
        // exclusively by the publisher to avoid double generation costs
        const enriched = await injectCharts(
          content,
          meta?.title || "Article",
          broadcast,
        );

        if (enriched !== content) {
          await ArticleRepository.setStepData(workflowId, 6, {
            ...(step6Data as Record<string, unknown>),
            data: {
              ...((step6Data as Record<string, unknown>).data as Record<
                string,
                unknown
              >),
              articleContent: enriched,
            },
          });
        }
      }

      const googleDocsResult = await GoogleDocsExportService.run(workflowId, {
        abortSignal: signal,
      });

      try {
        await ContentfulPublisherService.run(workflowId, {
          abortSignal: signal,
          pipelineId,
          googleDocsResult,
        });
      } catch (e) {
        console.error(
          `[Pipeline] Contentful publish failed: ${e instanceof Error ? e.message : e}`,
        );
        ArticleWS.broadcastEvent(
          workflowId,
          buildStepUpdate(
            workflowId,
            "7",
            "error",
            `Contentful publish failed: ${e instanceof Error ? e.message : e}`,
          ),
        );
        throw e; // propagate so the pipeline records this step as failed
      }
      break;
    }
    default:
      throw new Error(`Unknown step: ${step}`);
  }
}

const PIPELINE_KEY = (id: string) => `pipeline:state:${id}`;
const PIPELINE_TTL = 7 * 24 * 60 * 60; // 7 days

async function saveState(
  pipelineId: string,
  state: PipelineState,
): Promise<void> {
  const { redis } = await import("bun");
  await redis.setex(
    PIPELINE_KEY(pipelineId),
    PIPELINE_TTL,
    JSON.stringify(state),
  );
}
