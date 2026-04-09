import { Langfuse } from "langfuse";
import { env } from "../env";

/** Strip connection strings and API keys from error messages before sending to third parties */
export function sanitizeForExport(msg: string): string {
  return msg
    .replace(
      /(?:redis|postgresql|mysql|mongodb):\/\/[^\s]+/gi,
      "[REDACTED_URL]",
    )
    .replace(
      /(?:sk-|sk_|pk-|pk_|Bearer |phc_|phx_)[A-Za-z0-9_\-]+/g,
      "[REDACTED_KEY]",
    )
    .slice(0, 500);
}

let _client: Langfuse | null = null;

function getClient(): Langfuse | null {
  if (!env.LANGFUSE_SECRET_KEY || !env.LANGFUSE_PUBLIC_KEY) return null;
  if (!_client) {
    _client = new Langfuse({
      secretKey: env.LANGFUSE_SECRET_KEY,
      publicKey: env.LANGFUSE_PUBLIC_KEY,
      baseUrl: env.LANGFUSE_BASE_URL || "https://us.cloud.langfuse.com",
      flushAt: 15,
      flushInterval: 10_000,
    });
  }
  return _client;
}

export interface LLMTraceParams {
  name: string;
  model: string;
  input: string;
  output?: string;
  inputTokens?: number;
  outputTokens?: number;
  durationMs: number;
  success: boolean;
  error?: string;
  metadata?: Record<string, unknown>;
  traceId?: string;
}

/** Fire-and-forget LLM generation trace */
export function traceLLMCall(params: LLMTraceParams): void {
  try {
    const client = getClient();
    if (!client) return;

    const trace = params.traceId
      ? client.trace({
          id: params.traceId,
          name: params.name,
          metadata: params.metadata,
        })
      : client.trace({ name: params.name, metadata: params.metadata });

    trace.generation({
      name: params.name,
      model: params.model,
      input: params.input,
      output: params.output,
      usage: {
        input: params.inputTokens,
        output: params.outputTokens,
      },
      startTime: new Date(Date.now() - params.durationMs),
      endTime: new Date(),
      level: params.success ? "DEFAULT" : "ERROR",
      statusMessage: params.error ? sanitizeForExport(params.error) : undefined,
      metadata: params.metadata,
    });
  } catch {
    // Fire-and-forget — never block the hot path
  }
}

export interface PipelineTraceParams {
  workflowId: string;
  pipelineId: string;
  step: number;
  stepName: string;
  durationMs: number;
  success: boolean;
  error?: string;
  metadata?: Record<string, unknown>;
}

/** Create a pipeline step trace */
export function traceStep(params: PipelineTraceParams): void {
  try {
    const client = getClient();
    if (!client) return;

    client.trace({
      id: `${params.pipelineId}-step-${params.step}`,
      name: `pipeline.step.${params.step}.${params.stepName}`,
      metadata: {
        workflowId: params.workflowId,
        pipelineId: params.pipelineId,
        step: params.step,
        stepName: params.stepName,
        durationMs: params.durationMs,
        success: params.success,
        error: params.error ? sanitizeForExport(params.error) : undefined,
        ...params.metadata,
      },
    });
  } catch {
    // Fire-and-forget
  }
}

export async function shutdownLangfuse(): Promise<void> {
  if (_client) {
    await _client.shutdownAsync().catch(() => {});
  }
}
