import type { StepStatus } from "@seo-machine/ws/protocol";

import { createEnvelope } from "@seo-machine/ws/protocol";

import { ImageGenerationWS } from "./connections";
import { ImageGenerationRepository } from "./db";
import type { ImageGenerationWorkflowStep, Status } from "./model";
import { WORKFLOW_STEPS } from "./model";

// ─────────────────────────────────────────────────────────────────────────────
// Sleep Utility
// ─────────────────────────────────────────────────────────────────────────────

export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// ─────────────────────────────────────────────────────────────────────────────
// Common Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

export interface Usage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  durationMs: number;
}

export interface StepDataBase<T> {
  data: T;
  usage?: Usage;
}

// ─────────────────────────────────────────────────────────────────────────────
// Step Runner - Unified Step Lifecycle Management
// ─────────────────────────────────────────────────────────────────────────────

export interface StepRunnerConfig {
  workflowId: string;
  step: number;
  runningMessage?: string;
  completeMessage?: string;
}

interface StepContext {
  updateMessage: (message: string) => void;
  broadcast: () => void;
  stepStatus: ImageGenerationWorkflowStep;
}

function buildStepUpdate(
  workflowId: string,
  stepPath: string,
  status: StepStatus,
  message: string,
) {
  return createEnvelope("step.update", {
    workflowId,
    stepPath,
    status,
    message,
  });
}

export async function runStep<T>(
  config: StepRunnerConfig,
  executor: (ctx: StepContext) => Promise<T>,
): Promise<T> {
  const { workflowId, step, runningMessage, completeMessage } = config;

  const stepConfig = WORKFLOW_STEPS.find((s) => s.step === step);
  if (!stepConfig) {
    throw new Error(`Unknown step: ${step}`);
  }

  const stepPath = String(step);

  const stepStatus: ImageGenerationWorkflowStep = {
    workflowId,
    step,
    status: "running",
    stepName: stepConfig.name,
    message: runningMessage ?? `${stepConfig.name} is running.`,
    data: {},
  };

  const broadcastV1 = (status: StepStatus, message: string) => {
    ImageGenerationWS.broadcastEvent(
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
    await ImageGenerationRepository.addStep(stepStatus);
    broadcastV1("running", stepStatus.message);

    const result = await executor(ctx);

    stepStatus.status = "complete";
    stepStatus.message = completeMessage ?? `${stepConfig.name} is complete.`;

    await ImageGenerationRepository.updateStep(stepStatus);
    broadcastV1("complete", stepStatus.message);

    return result;
  } catch (e) {
    stepStatus.status = "error";
    stepStatus.message =
      e instanceof Error ? e.message : `${stepConfig.name} errored.`;

    await ImageGenerationRepository.updateStep(stepStatus);
    broadcastV1("error", stepStatus.message);

    throw new Error(`${stepConfig.name} errored.`, { cause: e });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Usage Builder
// ─────────────────────────────────────────────────────────────────────────────

interface TotalUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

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

export function createStepStatus(
  workflowId: string,
  step: number,
  overrides?: Partial<Pick<ImageGenerationWorkflowStep, "status" | "message">>,
): ImageGenerationWorkflowStep {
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
  };
}

export async function updateStepStatus(
  stepStatus: ImageGenerationWorkflowStep,
  status: Status,
  message: string,
): Promise<void> {
  stepStatus.status = status;
  stepStatus.message = message;
  await ImageGenerationRepository.updateStep(stepStatus);

  const stepPath = String(stepStatus.step);
  ImageGenerationWS.broadcastEvent(
    stepStatus.workflowId,
    buildStepUpdate(
      stepStatus.workflowId,
      stepPath,
      status as StepStatus,
      message,
    ),
  );
}

export function broadcastStepMessage(
  stepStatus: ImageGenerationWorkflowStep,
  message: string,
): void {
  stepStatus.message = message;

  const stepPath = String(stepStatus.step);
  ImageGenerationWS.broadcastEvent(
    stepStatus.workflowId,
    buildStepUpdate(
      stepStatus.workflowId,
      stepPath,
      stepStatus.status as StepStatus,
      message,
    ),
  );
}
