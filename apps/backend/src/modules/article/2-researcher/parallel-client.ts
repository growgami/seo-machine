import Parallel from "parallel-web";
import { env } from "../../../env";

let _client: Parallel | null = null;
function getClient(): Parallel {
  if (!_client) {
    _client = new Parallel({ apiKey: env.PARALLEL_API_KEY });
  }
  return _client;
}

export type ParallelTaskStatus = "processing" | "completed" | "failed";

export interface ParallelTaskRunResponse {
  run_id: string;
  status: ParallelTaskStatus;
  output?: {
    type: "json";
    content: Record<string, unknown>;
    basis: FieldBasis[];
    output_schema?: Record<string, unknown>;
  };
  created_at?: string;
  completed_at?: string;
  error?: string;
}

export interface FieldBasis {
  field: string;
  citations: Array<{
    url: string;
    title?: string;
    excerpts: string[];
  }>;
  reasoning: string;
  confidence: "high" | "medium" | "low";
}

export interface CreateTaskParams {
  input: string; // Research prompt from Step 1
}

export interface PollOptions {
  maxWaitMs?: number; // Default: 3600000 (1 hour)
  pollIntervalMs?: number; // Default: 25000 (25 seconds)
  onStatusUpdate?: (status: ParallelTaskStatus) => void;
}

// ─── SSE Progress Streaming ────────────────────────────────

export interface ProgressUpdate {
  pagesRead: number | null;
  pagesConsidered: number | null;
  currentActivity: string | null;
  progressMeter: number;
}

export interface StreamOptions {
  onProgress: (update: ProgressUpdate) => void;
  signal?: AbortSignal;
}

export async function createResearchTask(
  params: CreateTaskParams,
): Promise<{ runId: string }> {
  // Cast to any to pass beta options (SDK types don't include these yet)
  const taskRun = await getClient().beta.taskRun.create({
    input: params.input,
    processor: "pro", // STEP2-02: ultra processor with auto schema
    enable_events: true, // Enable SSE progress events
    betas: ["events-sse-2025-07-24"],
    // biome-ignore lint/suspicious/noExplicitAny: SDK types lag behind beta features
  } as any);

  return { runId: taskRun.run_id };
}

export async function pollUntilComplete(
  runId: string,
  options: PollOptions = {},
): Promise<ParallelTaskRunResponse> {
  const {
    maxWaitMs = 3600000, // 1 hour
    pollIntervalMs = 25000, // 25 seconds (SDK recommended)
    onStatusUpdate,
  } = options;

  const maxAttempts = Math.ceil(maxWaitMs / pollIntervalMs);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      // SDK's result() method handles long-polling internally
      const result = await getClient().taskRun.result(runId, {
        timeout: Math.floor(pollIntervalMs / 1000),
      });

      onStatusUpdate?.("completed");

      // Validate that we received JSON output (expected with ultra processor)
      if (!result.output) {
        throw new Error("Parallel task completed with no output");
      }
      if (result.output.type !== "json") {
        throw new Error(
          `Expected JSON output from ultra processor, got: ${result.output.type}`,
        );
      }

      return {
        run_id: runId,
        status: "completed",
        output: {
          type: "json" as const,
          content: result.output.content as Record<string, unknown>,
          basis: result.output.basis as FieldBasis[],
          output_schema: result.output.output_schema as
            | Record<string, unknown>
            | undefined,
        },
        completed_at: new Date().toISOString(),
      };
    } catch (error) {
      // Fail immediately on non-retryable HTTP errors
      const status =
        (error as { status?: number; statusCode?: number }).status ??
        (error as { statusCode?: number }).statusCode;
      if (status && status >= 400 && status !== 429 && status !== 503) {
        throw error;
      }
      // If not last attempt, continue polling
      if (attempt < maxAttempts - 1) {
        onStatusUpdate?.("processing");
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
        continue;
      }
      throw error;
    }
  }

  throw new Error(`Research task timed out after ${maxWaitMs}ms`);
}

export async function streamProgressEvents(
  runId: string,
  options: StreamOptions,
): Promise<void> {
  console.log(`[SSE] Starting stream for runId: ${runId}`);
  // Cast to any to pass beta headers (SDK types don't include beta options yet)
  const stream = await getClient().beta.taskRun.events(runId, {
    betas: ["events-sse-2025-07-24"],
  } as Record<string, unknown>);
  console.log(`[SSE] Stream connected`);

  try {
    for await (const event of stream) {
      if (options.signal?.aborted) {
        console.log(`[SSE] Stream aborted`);
        break;
      }

      // Cast to unknown first - beta API types are incomplete
      const evt = event as unknown as Record<string, unknown>;
      console.log(`[SSE] Event received:`, JSON.stringify(evt, null, 2));

      if (evt.type === "task_run.progress_stats") {
        const sourceStats = evt.source_stats as
          | Record<string, number>
          | undefined;
        const update = {
          pagesRead: sourceStats?.num_sources_read ?? null,
          pagesConsidered: sourceStats?.num_sources_considered ?? null,
          currentActivity: null,
          progressMeter: (evt.progress_meter as number) ?? 0,
        };
        console.log(`[SSE] Progress stats:`, update);
        options.onProgress(update);
      }

      if (
        typeof evt.type === "string" &&
        evt.type.startsWith("task_run.progress_msg.")
      ) {
        const update = {
          pagesRead: null,
          pagesConsidered: null,
          currentActivity: (evt.message as string) ?? null,
          progressMeter: 0,
        };
        console.log(`[SSE] Progress message:`, update);
        options.onProgress(update);
      }
    }
    console.log(`[SSE] Stream ended`);
  } catch (error) {
    // Stream cancelled or connection closed - expected during cleanup
    if (options.signal?.aborted) {
      console.log(`[SSE] Stream closed (aborted)`);
      return;
    }
    console.error(`[SSE] Stream error:`, error);
    throw error;
  }
}

export const ParallelResearchClient = {
  createResearchTask,
  pollUntilComplete,
  streamProgressEvents,
};
