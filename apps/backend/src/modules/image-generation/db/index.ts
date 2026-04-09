import { redis } from "bun";

import type {
  ImageGenerationMetadata,
  ImageGenerationWorkflowStatus,
  ImageGenerationWorkflowStep,
  Status,
} from "../model";

export const ImageGenerationRepository = {
  getStatus,
  getOrInitStatus,
  addStep,
  updateStep,
  setWorkflowStatus,
  setStepData,
  getStepData,
  hasStepData,
  clearStepData,
  setMetadata,
  getMetadata,
};

const STATUS_KEY = (workflowId: string) => `image-gen:${workflowId}`;
const STEP_DATA_KEY = (workflowId: string, stepNumber: number) =>
  `image-gen:${workflowId}:data:${stepNumber}`;
const METADATA_KEY = (workflowId: string) => `image-gen:${workflowId}:metadata`;

/** TTL for all image generation keys: 7 days */
const KEY_TTL_SECONDS = 7 * 24 * 60 * 60;

async function setStatus(data: ImageGenerationWorkflowStatus) {
  await redis.setex(
    STATUS_KEY(data.workflowId),
    KEY_TTL_SECONDS,
    JSON.stringify(data),
  );
}

async function setWorkflowStatus(workflowId: string, status: Status) {
  const current = await getOrInitStatus(workflowId);
  current.status = status;
  await setStatus(current);
}

async function getStatus(workflowId: string) {
  const data = await redis.get(STATUS_KEY(workflowId));

  if (data) {
    return JSON.parse(data as string) as ImageGenerationWorkflowStatus;
  }

  throw new Error(`Image generation workflow ( ${workflowId} ) not found`);
}

async function getOrInitStatus(
  workflowId: string,
): Promise<ImageGenerationWorkflowStatus> {
  const data = await redis.get(STATUS_KEY(workflowId));

  if (data) {
    return JSON.parse(data as string) as ImageGenerationWorkflowStatus;
  }

  // Return default not-started state
  const initial: ImageGenerationWorkflowStatus = {
    workflowId,
    currentStep: 0,
    status: "not-started",
    steps: [],
  };
  return initial;
}

async function addStep(step: ImageGenerationWorkflowStep) {
  // Special handling for step 1: Check if we're starting fresh or rerunning
  if (step.step === 1) {
    const existingStatus = await redis.get(STATUS_KEY(step.workflowId));

    if (existingStatus) {
      // Workflow already exists - this is a rerun, preserve other steps
      const status = JSON.parse(
        existingStatus as string,
      ) as ImageGenerationWorkflowStatus;
      const existingIndex = status.steps.findIndex((s) => s.step === 1);

      status.currentStep = step.step;
      status.status = step.status;

      if (existingIndex !== -1) {
        status.steps[existingIndex] = step;
      } else {
        status.steps.unshift(step);
      }

      await setStatus(status);
      return;
    }

    // No existing status - fresh workflow start
    const status: ImageGenerationWorkflowStatus = {
      workflowId: step.workflowId,
      currentStep: step.step,
      status: step.status,
      steps: [step],
    };

    await setStatus(status);
    return;
  }

  const status = await getStatus(step.workflowId);

  // Find if this step already exists
  const existingIndex = status.steps.findIndex((s) => s.step === step.step);

  status.currentStep = step.step;
  status.status = step.status;

  if (existingIndex !== -1) {
    status.steps[existingIndex] = step;
  } else {
    status.steps.push(step);
  }

  await setStatus(status);
}

async function updateStep(step: ImageGenerationWorkflowStep) {
  const status = await getStatus(step.workflowId);

  const stepIndex = status.steps.findIndex((s) => s.step === step.step);

  status.currentStep = step.step;
  status.status = step.status;

  if (stepIndex !== -1) {
    status.steps[stepIndex] = step;
  } else {
    status.steps.push(step);
  }

  await setStatus(status);
}

async function setStepData<T>(workflowId: string, stepNumber: number, data: T) {
  await redis.setex(
    STEP_DATA_KEY(workflowId, stepNumber),
    KEY_TTL_SECONDS,
    JSON.stringify(data),
  );
}

async function getStepData<T>(
  workflowId: string,
  stepNumber: number,
): Promise<T> {
  const data = await redis.get(STEP_DATA_KEY(workflowId, stepNumber));

  if (data) {
    return JSON.parse(data as string) as T;
  }

  throw new Error(
    `Image generation step data ( ${workflowId} / ${stepNumber} ) not found`,
  );
}

async function hasStepData(
  workflowId: string,
  stepNumber: number,
): Promise<boolean> {
  const data = await redis.get(STEP_DATA_KEY(workflowId, stepNumber));
  return data !== null;
}

async function clearStepData(
  workflowId: string,
  stepNumber: number,
): Promise<void> {
  await redis.del(STEP_DATA_KEY(workflowId, stepNumber));
}

async function setMetadata(
  workflowId: string,
  metadata: ImageGenerationMetadata,
) {
  await redis.setex(
    METADATA_KEY(workflowId),
    KEY_TTL_SECONDS,
    JSON.stringify(metadata),
  );
}

async function getMetadata(
  workflowId: string,
): Promise<ImageGenerationMetadata> {
  const data = await redis.get(METADATA_KEY(workflowId));

  if (data) {
    return JSON.parse(data as string) as ImageGenerationMetadata;
  }

  throw new Error(
    `Metadata for image generation workflow ( ${workflowId} ) not found`,
  );
}
