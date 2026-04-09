import type { StepStatus } from "@seo-machine/ws/protocol";
import type { ArticleWorkflowStep, Status } from "./model";
import { buildStepUpdate } from "@seo-machine/ws/features/article";

import { ArticleWS } from "./connections";
import { ArticleRepository } from "./db";
import { WORKFLOW_STEPS } from "./model";

// ─────────────────────────────────────────────────────────────────────────────
// Sleep Utility
// ─────────────────────────────────────────────────────────────────────────────

export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// ─────────────────────────────────────────────────────────────────────────────
// Common Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Common reasoning structure returned by AI models
 */
export interface Reasoning {
  type: string;
  text: string;
}

/**
 * Common usage statistics for LLM calls
 */
export interface Usage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  durationMs: number;
}

/**
 * Base interface for all step data stored in Redis.
 * Generic `T` is the step-specific payload.
 */
export interface StepDataBase<T> {
  data: T;
  reasoning?: Reasoning[];
  usage?: Usage;
}

// ─────────────────────────────────────────────────────────────────────────────
// Duration Measurement
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Wraps an async function and measures its execution time.
 * Returns the result along with the duration in milliseconds.
 */
export async function measureDuration<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; durationMs: number }> {
  const startTime = performance.now();
  const result = await fn();
  const durationMs = Math.floor(performance.now() - startTime);
  return { result, durationMs };
}

// ─────────────────────────────────────────────────────────────────────────────
// Step Runner - Unified Step Lifecycle Management
// ─────────────────────────────────────────────────────────────────────────────

export interface StepRunnerConfig {
  workflowId: string;
  step: number;
  /** Override the initial "running" message */
  runningMessage?: string;
  /** Override the "complete" message */
  completeMessage?: string;
}

interface StepContext {
  /** Update the broadcast message without changing status */
  updateMessage: (message: string) => void;
  /** Broadcast current status (useful for incremental updates) */
  broadcast: () => void;
  /** Access to the current step status object */
  stepStatus: ArticleWorkflowStep;
}

/**
 * Unified step lifecycle runner. Handles:
 * - Initial status creation and broadcast
 * - Success/error status updates
 * - Consistent error handling
 *
 * @example
 * ```ts
 * await runStep(
 *   { workflowId, step: 1, runningMessage: "Planning..." },
 *   async (ctx) => {
 *     ctx.updateMessage("Working on subtask...");
 *     await doWork();
 *   }
 * );
 * ```
 */
export async function runStep<T>(
  config: StepRunnerConfig,
  executor: (ctx: StepContext) => Promise<T>,
): Promise<T> {
  const { workflowId, step, runningMessage, completeMessage } = config;

  // Lookup step config from WORKFLOW_STEPS
  const stepConfig = WORKFLOW_STEPS.find((s) => s.step === step);
  if (!stepConfig) {
    throw new Error(`Unknown step: ${step}`);
  }

  const stepPath = String(step);

  const stepStatus: ArticleWorkflowStep = {
    workflowId,
    step,
    status: "running",
    stepName: stepConfig.name,
    message: runningMessage ?? `${stepConfig.name} is running.`,
    data: {},
  };

  // Helper to broadcast in v1 format
  const broadcastV1 = (status: StepStatus, message: string) => {
    ArticleWS.broadcastEvent(
      workflowId,
      buildStepUpdate(workflowId, stepPath, status, message),
    );
  };

  const updateMessage = (message: string) => {
    stepStatus.message = message;
    broadcastV1(stepStatus.status as StepStatus, message);
  };

  const broadcast = () => {
    broadcastV1(stepStatus.status as StepStatus, stepStatus.message);
  };

  const ctx: StepContext = { updateMessage, broadcast, stepStatus };

  try {
    // Initialize step
    await ArticleRepository.addStep(stepStatus);
    broadcastV1("running", stepStatus.message);

    // Execute the step logic
    const result = await executor(ctx);

    // Mark complete
    stepStatus.status = "complete";
    stepStatus.message = completeMessage ?? `${stepConfig.name} is complete.`;

    await ArticleRepository.updateStep(stepStatus);
    broadcastV1("complete", stepStatus.message);

    return result;
  } catch (e) {
    // Mark error
    stepStatus.status = "error";
    stepStatus.message =
      e instanceof Error ? e.message : `${stepConfig.name} errored.`;

    try {
      await ArticleRepository.updateStep(stepStatus);
      broadcastV1("error", stepStatus.message);
    } catch (updateError) {
      console.error(
        `[runStep] Failed to persist error state for step ${step}:`,
        updateError,
      );
    }

    throw new Error(
      e instanceof Error ? e.message : `${stepConfig.name} errored.`,
      { cause: e },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Usage Builder - Consistent usage object construction
// ─────────────────────────────────────────────────────────────────────────────

interface TotalUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

/**
 * Builds a standardized Usage object from AI SDK's totalUsage and measured duration.
 */
export function buildUsage(totalUsage: TotalUsage, durationMs: number): Usage {
  return {
    inputTokens: totalUsage.inputTokens,
    outputTokens: totalUsage.outputTokens,
    totalTokens: totalUsage.totalTokens,
    durationMs,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Step Status Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates a step status object for a given step number.
 * Useful for custom step management (e.g., multi-model Article Writer).
 */
export function createStepStatus(
  workflowId: string,
  step: number,
  overrides?: Partial<
    Pick<ArticleWorkflowStep, "status" | "message" | "modelKey">
  >,
): ArticleWorkflowStep {
  const stepConfig = WORKFLOW_STEPS.find((s) => s.step === step);
  if (!stepConfig) {
    throw new Error(`Unknown step: ${step}`);
  }

  return {
    workflowId,
    step,
    status: overrides?.status ?? "running",
    stepName: stepConfig.name,
    message: overrides?.message ?? `${stepConfig.name} is running.`,
    data: {},
    modelKey: overrides?.modelKey,
  };
}

/**
 * Updates step status to a new state and broadcasts.
 * Emits both legacy and new protocol formats.
 */
export async function updateStepStatus(
  stepStatus: ArticleWorkflowStep,
  status: Status,
  message: string,
): Promise<void> {
  stepStatus.status = status;
  stepStatus.message = message;
  await ArticleRepository.updateStep(stepStatus);

  // V1 protocol format - use hierarchical stepPath for model-specific updates
  const stepPath = stepStatus.modelKey
    ? `${stepStatus.step}.${stepStatus.modelKey}`
    : String(stepStatus.step);
  ArticleWS.broadcastEvent(
    stepStatus.workflowId,
    buildStepUpdate(
      stepStatus.workflowId,
      stepPath,
      status as StepStatus,
      message,
    ),
  );
}

/**
 * Broadcasts a step status without persisting to repository.
 * Useful for transient updates during long-running operations.
 * Emits both legacy and new protocol formats.
 */
export function broadcastStepMessage(
  stepStatus: ArticleWorkflowStep,
  message: string,
): void {
  stepStatus.message = message;

  // V1 protocol format
  const stepPath = stepStatus.modelKey
    ? `${stepStatus.step}.${stepStatus.modelKey}`
    : String(stepStatus.step);
  ArticleWS.broadcastEvent(
    stepStatus.workflowId,
    buildStepUpdate(
      stepStatus.workflowId,
      stepPath,
      stepStatus.status as StepStatus,
      message,
    ),
  );
}
