import { createResearchProgress } from "@seo-machine/ws/features/article";
import { env } from "../../../env";
import { ArticleRepository } from "../db";
import { ArticleWS } from "../connections";
import { runStep, type StepDataBase } from "../utils";
import { PerplexityResearchClient, type FieldBasis } from "./perplexity-client";
import {
  ParallelResearchClient,
  type ParallelTaskRunResponse,
} from "./parallel-client";

export const ArticleResearcherService = {
  run,
};

interface PlannerPayload {
  prompt: string;
}

type PlannerData = StepDataBase<PlannerPayload>;

export interface ResearcherData {
  // Research task identifier
  runId: string;

  // Structured JSON content from research
  content: Record<string, unknown>;

  // Reasoning and sources data
  basis: FieldBasis[];

  // Backward compatibility for Step 3/4
  // JSON stringified version of content
  report: string;

  // Final stats from SSE stream
  finalStats: {
    pagesRead: number;
    pagesConsidered: number;
  };

  // Timeline of key milestones
  timeline: Array<{
    timestamp: number;
    event: string;
  }>;

  // Metadata
  createdAt: number;
  finishedAt: number;
  model: string;
}

async function run(
  workflowId: string,
  options?: { abortSignal?: AbortSignal },
) {
  const usePerplexity = Boolean(env.PERPLEXITY_API_KEY);

  await runStep(
    {
      workflowId,
      step: 2,
      runningMessage: usePerplexity
        ? "Starting Perplexity deep research..."
        : "Starting Parallel AI research...",
      completeMessage: "Research complete.",
    },
    async (ctx) => {
      // Get research prompt from planner (step 1)
      const plannerData = await ArticleRepository.getStepData<PlannerData>(
        workflowId,
        1,
      );
      const researchPrompt = plannerData?.data?.prompt;
      if (!researchPrompt) {
        throw new Error(
          "Planner data missing or incomplete — run Step 1 first",
        );
      }

      if (usePerplexity) {
        await runPerplexityResearch(
          workflowId,
          researchPrompt,
          ctx,
          options?.abortSignal,
        );
      } else {
        await runParallelResearch(
          workflowId,
          researchPrompt,
          ctx,
          options?.abortSignal,
        );
      }
    },
  );
}

// ─── Perplexity path ──────────────────────────────────────

interface StepContext {
  updateMessage: (message: string) => void;
  broadcast: () => void;
  stepStatus: { data?: unknown };
}

async function runPerplexityResearch(
  workflowId: string,
  researchPrompt: string,
  ctx: StepContext,
  signal?: AbortSignal,
) {
  ctx.updateMessage("Sending to Perplexity deep research...");

  // Broadcast initial progress
  ArticleWS.broadcastEvent(
    workflowId,
    createResearchProgress({
      workflowId,
      stepPath: "2.researcher",
      pagesRead: null,
      pagesConsidered: null,
      currentActivity: "Perplexity sonar-deep-research processing...",
      progressMeter: 25,
    }),
  );

  const startTime = Date.now();
  const result = await PerplexityResearchClient.createAndRunResearch(
    {
      input: researchPrompt,
    },
    { signal },
  );

  if (!result.output) {
    throw new Error("Research completed without output");
  }

  // Broadcast completion
  ArticleWS.broadcastEvent(
    workflowId,
    createResearchProgress({
      workflowId,
      stepPath: "2.researcher",
      pagesRead: result.output.basis.length,
      pagesConsidered: result.output.basis.length,
      currentActivity: "Research complete",
      progressMeter: 100,
    }),
  );

  const researcherData: ResearcherData = {
    runId: result.run_id,
    content: result.output.content,
    basis: result.output.basis,
    report: JSON.stringify(result.output.content, null, 2),
    finalStats: {
      pagesRead: result.output.basis.length,
      pagesConsidered: result.output.basis.length,
    },
    timeline: [
      { timestamp: startTime, event: "Research started (Perplexity)" },
      { timestamp: Date.now(), event: "Research completed" },
    ],
    createdAt: startTime,
    finishedAt: Date.now(),
    model: "perplexity-sonar-deep-research",
  };

  await ArticleRepository.setStepData(workflowId, 2, researcherData);
  ctx.stepStatus.data = { runId: result.run_id };
}

// ─── Parallel AI path (legacy) ────────────────────────────

async function runParallelResearch(
  workflowId: string,
  researchPrompt: string,
  ctx: StepContext,
  signal?: AbortSignal,
) {
  ctx.updateMessage("Creating Parallel AI research task...");

  const startTime = Date.now();
  const { runId } = await ParallelResearchClient.createResearchTask({
    input: researchPrompt,
  });

  await ArticleRepository.setStepData(workflowId, 2, {
    runId,
    status: "processing",
    createdAt: Date.now(),
  });

  ctx.updateMessage(`Research in progress (ID: ${runId})...`);

  const controller = new AbortController();
  let onAbort: (() => void) | undefined;
  if (signal?.aborted) {
    controller.abort(signal.reason);
  } else if (signal) {
    onAbort = () => controller.abort(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
  }
  let latestProgress = {
    pagesRead: null as number | null,
    pagesConsidered: null as number | null,
    currentActivity: null as string | null,
    progressMeter: 0,
  };

  const timeline: Array<{ timestamp: number; event: string }> = [];

  const streamPromise = ParallelResearchClient.streamProgressEvents(runId, {
    onProgress: (update) => {
      if (update.pagesRead !== null)
        latestProgress.pagesRead = update.pagesRead;
      if (update.pagesConsidered !== null)
        latestProgress.pagesConsidered = update.pagesConsidered;
      if (update.currentActivity !== null)
        latestProgress.currentActivity = update.currentActivity;
      if (update.progressMeter > 0)
        latestProgress.progressMeter = update.progressMeter;

      if (
        update.currentActivity &&
        !update.currentActivity.startsWith("http")
      ) {
        timeline.push({
          timestamp: Date.now(),
          event: update.currentActivity,
        });
      }

      ArticleWS.broadcastEvent(
        workflowId,
        createResearchProgress({
          workflowId,
          stepPath: "2.researcher",
          pagesRead: latestProgress.pagesRead,
          pagesConsidered: latestProgress.pagesConsidered,
          currentActivity: latestProgress.currentActivity,
          progressMeter: latestProgress.progressMeter,
        }),
      );
    },
    signal: controller.signal,
  }).catch((err) => {
    console.error("[Researcher] SSE stream error:", err);
  });

  let result: ParallelTaskRunResponse;
  try {
    result = await ParallelResearchClient.pollUntilComplete(runId, {
      onStatusUpdate: (status) => {
        ctx.updateMessage(`Research status: ${status}`);
      },
    });
  } catch (pollError) {
    try {
      await ArticleRepository.clearStepData(workflowId, 2);
    } catch {
      /* best-effort cleanup of intermediate state */
    }
    throw pollError;
  } finally {
    controller.abort();
    if (onAbort && signal) signal.removeEventListener("abort", onAbort);
    await streamPromise;
  }

  if (!result.output) {
    throw new Error("Research completed without output");
  }

  const researcherData: ResearcherData = {
    runId: result.run_id,
    content: result.output.content,
    basis: result.output.basis as FieldBasis[],
    report: JSON.stringify(result.output.content, null, 2),
    finalStats: {
      pagesRead: latestProgress.pagesRead ?? 0,
      pagesConsidered: latestProgress.pagesConsidered ?? 0,
    },
    timeline,
    createdAt: startTime,
    finishedAt: Date.now(),
    model: "parallel-ultra",
  };

  await ArticleRepository.setStepData(workflowId, 2, researcherData);
  ctx.stepStatus.data = { runId: result.run_id };
}
