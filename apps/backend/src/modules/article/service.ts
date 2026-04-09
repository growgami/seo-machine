import type { ModelKey } from "./4-article-writer/model";
import type { ArticleWorkflowStep } from "./model";
import type { StepDataBase } from "./utils";
import { buildStepUpdate } from "@seo-machine/ws/features/article";

import { ArticlePlannerService } from "./1-planner/service";
import { ArticleResearcherService } from "./2-researcher/service";
import { ArticleWritingPlanService } from "./3-writing-plan/service";
import { ArticleWriterService } from "./4-article-writer/service";
import { ArticleAssessmentService } from "./5-assessment/service";
import { ArticleFactCheckerService } from "./6-fact-checker/service";
import { ContentfulPublisherService } from "./7-publisher/service";
import { GoogleDocsExportService } from "./7-google-docs/service";
import { ArticleWS } from "./connections";
import { ArticleRepository } from "./db";
import { PipelineOrchestrator } from "./orchestrator/service";

const runningWorkflows = new Map<string, AbortController>();

export interface WorkflowMetadata {
  title: string;
  keywords: string;
  topic?: string;
  description?: string;
  tags?: string;
  wordCount?: { min: number; max: number };
  publishTarget?: "contentful" | "google-docs" | "both" | "none";
  keywordTargetId?: string;
  selectedKeywordTarget?: {
    keyword: string;
    clusterId?: string;
    opportunity?: number;
    rationale?: string;
    suggestedTitle?: string;
  };
  stylePreset?: "default";
  userId?: string;
}

export const ArticleService = {
  generateArticle,
  cancelWorkflow,
  rerunStep,
  isRunning: (workflowId: string) => runningWorkflows.has(workflowId),
};

/**
 * Checks if step data already exists. If so, broadcasts a "complete" status
 * indicating the step was skipped and returns true. Otherwise returns false.
 */
async function skipIfDataExists(
  workflowId: string,
  stepNumber: number,
  stepName: string,
): Promise<boolean> {
  const hasData = await ArticleRepository.hasStepData(workflowId, stepNumber);

  if (hasData) {
    const stepStatus: ArticleWorkflowStep = {
      workflowId,
      step: stepNumber,
      status: "complete",
      stepName,
      message: `Skipped - using cached data.`,
    };

    await ArticleRepository.addStep(stepStatus);
    ArticleWS.broadcastEvent(
      workflowId,
      buildStepUpdate(
        workflowId,
        String(stepNumber),
        "complete",
        stepStatus.message,
      ),
    );
    return true;
  }

  return false;
}

async function generateArticle(
  workflowId: string,
  metadata?: WorkflowMetadata,
) {
  const controller = new AbortController();
  runningWorkflows.set(workflowId, controller);

  const abortSignal = controller.signal;
  let hadError = false;

  try {
    // Store metadata in Redis for future steps
    if (metadata) {
      console.log(
        "[generateArticle] Storing metadata with wordCount:",
        JSON.stringify(metadata.wordCount),
      );
      await ArticleRepository.setMetadata(workflowId, metadata);
    }

    // Step 1: Planner
    if (!(await skipIfDataExists(workflowId, 1, "Planner"))) {
      await ArticlePlannerService.run(workflowId, { metadata, abortSignal });
    }

    // Step 2: Researcher
    if (!(await skipIfDataExists(workflowId, 2, "Researcher"))) {
      await ArticleResearcherService.run(workflowId, { abortSignal });
    }
    if (abortSignal.aborted) throw new Error("Workflow cancelled");

    // Step 3: Writing Planner
    if (!(await skipIfDataExists(workflowId, 3, "Writing Plan"))) {
      await ArticleWritingPlanService.run(workflowId, { abortSignal });
    }
    if (abortSignal.aborted) throw new Error("Workflow cancelled");

    // Step 4: Article Writer
    if (!(await skipIfDataExists(workflowId, 4, "Article Writer"))) {
      await ArticleWriterService.run(workflowId, {
        userId: metadata?.userId,
        abortSignal,
      });
    }
    if (abortSignal.aborted) throw new Error("Workflow cancelled");

    // Step 5: Article Assessment
    if (!(await skipIfDataExists(workflowId, 5, "Article Assessment"))) {
      await ArticleAssessmentService.run(workflowId, { abortSignal });
    }
    if (abortSignal.aborted) throw new Error("Workflow cancelled");

    // Step 6: Fact Checker
    if (!(await skipIfDataExists(workflowId, 6, "Fact Checker"))) {
      await ArticleFactCheckerService.run(workflowId, { abortSignal });
    }
    if (abortSignal.aborted) throw new Error("Workflow cancelled");

    // Step 7: Publisher (image injection + Google Docs + Contentful)
    if (!(await skipIfDataExists(workflowId, 7, "Publisher"))) {
      await runPublishStep(workflowId, abortSignal);
    }
    await aggregatePipelineCost(workflowId);
  } catch (err) {
    hadError = true;
    throw err;
  } finally {
    // Persist cancelled status if workflow was aborted
    if (controller.signal.aborted) {
      await ArticleRepository.setWorkflowStatus(workflowId, "cancelled");
    } else if (hadError) {
      await ArticleRepository.setWorkflowStatus(workflowId, "error");
    }
    runningWorkflows.delete(workflowId);
  }
}

function cancelWorkflow(workflowId: string): boolean {
  const controller = runningWorkflows.get(workflowId);
  if (controller) {
    controller.abort();
    // Don't delete from map here — let the finally block in generateArticle handle cleanup
    // to prevent a concurrent start() racing in before the previous run fully unwinds
    return true;
  }
  return false;
}

async function rerunStep(
  workflowId: string,
  stepNumber: number,
  modelKey?: string,
  cascade?: boolean,
) {
  // Guard: prevent rerun while a full pipeline is running
  if (
    runningWorkflows.has(workflowId) ||
    PipelineOrchestrator.isRunning(workflowId)
  ) {
    throw new Error(
      "Cannot rerun: workflow is currently running. Cancel first.",
    );
  }

  // Register rerun so it can be cancelled
  const controller = new AbortController();
  runningWorkflows.set(workflowId, controller);

  try {
    // If cascade, clear all downstream data first
    if (cascade) {
      await ArticleRepository.clearDownstreamData(workflowId, stepNumber);
    }

    // Fetch userId from stored metadata for steps that need it
    let metadata: WorkflowMetadata | undefined;
    try {
      metadata = await ArticleRepository.getMetadata(workflowId);
    } catch (e) {
      console.warn(
        `[rerunStep] Failed to fetch metadata for ${workflowId}:`,
        e,
      );
    }
    const userId = metadata?.userId;

    // Run the requested step
    if (controller.signal.aborted) throw new Error("Workflow cancelled");
    await runStepByNumber(workflowId, stepNumber, modelKey, userId);

    // If cascade, run all downstream steps
    if (cascade) {
      for (let step = stepNumber + 1; step <= 7; step++) {
        if (controller.signal.aborted) throw new Error("Workflow cancelled");
        await runStepByNumber(workflowId, step, undefined, userId);
      }
    }
  } finally {
    runningWorkflows.delete(workflowId);
  }
}

/**
 * Helper to run a specific step by its number.
 */
async function runStepByNumber(
  workflowId: string,
  stepNumber: number,
  modelKey?: string,
  userId?: string,
) {
  switch (stepNumber) {
    case 1:
      await ArticlePlannerService.run(workflowId);
      break;
    case 2:
      await ArticleResearcherService.run(workflowId);
      break;
    case 3:
      await ArticleWritingPlanService.run(workflowId);
      break;
    case 4:
      await ArticleWriterService.run(workflowId, { skipCache: true, userId });
      break;
    case 5:
      // Support per-model re-assessment
      if (modelKey) {
        await ArticleAssessmentService.rerunModel(
          workflowId,
          modelKey as ModelKey,
        );
      } else {
        await ArticleAssessmentService.run(workflowId);
      }
      break;
    case 6:
      await ArticleFactCheckerService.run(workflowId);
      break;
    case 7:
      await runPublishStep(workflowId);
      break;
    default:
      throw new Error(`Unknown step: ${stepNumber}`);
  }
}

async function aggregatePipelineCost(workflowId: string): Promise<void> {
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalDurationMs = 0;

  for (const step of [1, 2, 3, 4, 5, 6]) {
    const data = await ArticleRepository.getStepData<StepDataBase<unknown>>(
      workflowId,
      step,
    );
    if (data?.usage) {
      totalInputTokens += data.usage.inputTokens ?? 0;
      totalOutputTokens += data.usage.outputTokens ?? 0;
      totalDurationMs += data.usage.durationMs ?? 0;
    }
  }

  console.log(
    `[Pipeline] Cost summary for ${workflowId}: ${totalInputTokens} in / ${totalOutputTokens} out / ${totalDurationMs}ms`,
  );
}

/**
 * Step 7: Publish pipeline — image injection + Google Docs export + Contentful draft.
 * Gracefully skips each sub-step if not configured.
 */
async function runPublishStep(
  workflowId: string,
  abortSignal?: AbortSignal,
): Promise<void> {
  const { injectImages } = await import("./7-publisher/image-injector");

  // Get the winning article
  let metadata: WorkflowMetadata | undefined;
  try {
    metadata = await ArticleRepository.getMetadata(workflowId);
  } catch (e) {
    console.warn(
      `[runPublishStep] Failed to fetch metadata for ${workflowId}:`,
      e,
    );
  }
  const factCheckerData = await ArticleRepository.getStepData(workflowId, 6);
  let articleMarkdown =
    (factCheckerData as Record<string, unknown>)?.data &&
    typeof (
      (factCheckerData as Record<string, unknown>).data as Record<
        string,
        unknown
      >
    )?.articleContent === "string"
      ? ((
          (factCheckerData as Record<string, unknown>).data as Record<
            string,
            unknown
          >
        ).articleContent as string)
      : null;

  if (!articleMarkdown) {
    // Fallback: get from Step 4/5
    const assessmentData = await ArticleRepository.getStepData(workflowId, 5);
    const winner =
      (assessmentData as Record<string, unknown>)?.data &&
      (
        (assessmentData as Record<string, unknown>).data as Record<
          string,
          unknown
        >
      )?.comparison
        ? ((
            (
              (assessmentData as Record<string, unknown>).data as Record<
                string,
                unknown
              >
            ).comparison as Record<string, unknown>
          ).winner as string)
        : null;

    if (winner) {
      const writerData = await ArticleRepository.getModelStepData(
        workflowId,
        4,
        winner,
      );
      articleMarkdown = (writerData as Record<string, unknown>)?.data
        ? ((
            (writerData as Record<string, unknown>).data as Record<
              string,
              unknown
            >
          )?.article as string)
        : null;
    }
  }

  if (!articleMarkdown) {
    // Record error state and broadcast
    const stepStatus: ArticleWorkflowStep = {
      workflowId,
      step: 7,
      status: "error",
      stepName: "Publisher",
      message: "No article content found for publishing",
    };
    await ArticleRepository.addStep(stepStatus);
    ArticleWS.broadcastEvent(
      workflowId,
      buildStepUpdate(workflowId, "7", "error", stepStatus.message),
    );
    return;
  }

  // 7a: Inject images into article
  const articleWithImages = await injectImages(
    articleMarkdown,
    metadata?.title || "Article",
    workflowId,
    (msg) => {
      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(workflowId, "7", "running", msg),
      );
    },
    metadata?.selectedKeywordTarget?.keyword ?? metadata?.keywords,
  );

  // Persist enriched content back to step 6 so downstream services read the image-injected version
  if (articleWithImages !== articleMarkdown) {
    const step6Data = await ArticleRepository.getStepData(workflowId, 6);
    if (step6Data) {
      await ArticleRepository.setStepData(workflowId, 6, {
        ...(step6Data as Record<string, unknown>),
        data: {
          ...((step6Data as Record<string, unknown>).data as Record<
            string,
            unknown
          >),
          articleContent: articleWithImages,
        },
      });
    }
  }

  // 7b: Google Docs export
  ArticleWS.broadcastEvent(
    workflowId,
    buildStepUpdate(workflowId, "7", "running", "Exporting to Google Docs..."),
  );
  const gdocsResult = await GoogleDocsExportService.run(workflowId, {
    abortSignal,
  });
  if (gdocsResult.status === "created") {
    console.log(`[Step7] Google Doc: ${gdocsResult.documentUrl}`);
  }

  // 7c: Contentful draft (ContentfulPublisherService.run handles step data persistence + WS broadcast via runStep)
  try {
    await ContentfulPublisherService.run(workflowId, {
      abortSignal,
      pipelineId: workflowId,
      googleDocsResult: gdocsResult,
    });
  } catch (e) {
    const { captureException } = await import("@sentry/bun");
    captureException(e, { extra: { workflowId, step: 7 } });
    console.error(
      `[Step7] Contentful failed: ${e instanceof Error ? e.message : e}`,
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
  }
}
