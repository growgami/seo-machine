import type {
  ArticleWorkflowStatus,
  ArticleWorkflowStep,
  Status,
} from "../model";
import { redis } from "bun";

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise((r) => setTimeout(r, 100 * 2 ** i));
    }
  }
  throw new Error("unreachable");
}

export const ArticleRepository = {
  getStatus,
  getOrInitStatus,
  addStep,
  updateStep,
  setWorkflowStatus,
  setStepData,
  getStepData,
  hasStepData,
  clearStepData,
  clearDownstreamData,
  setMetadata,
  getMetadata,
  listRecentWorkflows,
  // Per-model methods for step 4
  setModelStepData,
  getModelStepData,
  hasModelStepData,
  getAllModelStepData,
};

const STATUS_KEY = (workflowId: string) => `article:${workflowId}`;
const STEP_DATA_KEY = (workflowId: string, stepNumber: number) =>
  `article:${workflowId}:data:${stepNumber}`;
const MODEL_STEP_DATA_KEY = (
  workflowId: string,
  stepNumber: number,
  modelKey: string,
) => `article:${workflowId}:data:${stepNumber}:${modelKey}`;
const METADATA_KEY = (workflowId: string) => `article:${workflowId}:metadata`;

/** TTL for all workflow keys: 7 days */
const KEY_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface WorkflowMetadataDto {
  title: string;
  keywords: string;
  topic?: string;
  description?: string;
  tags?: string;
  wordCount?: { min: number; max: number };
  articleStructure?: string;
  publishTarget?: "contentful" | "google-docs" | "both" | "none";
  publishAt?: string; // ISO 8601 timestamp for scheduled publishing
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
  // Studio config fields
  articleType?: string;
  targetLength?: string;
  tone?: string;
  targetAudience?: string;
}

async function setStatus(data: ArticleWorkflowStatus) {
  await withRetry(() =>
    redis.setex(
      STATUS_KEY(data.workflowId),
      KEY_TTL_SECONDS,
      JSON.stringify(data),
    ),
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
    return JSON.parse(data as string) as ArticleWorkflowStatus;
  }

  throw new Error(`Workflow ( ${workflowId} ) not found`);
}

async function getOrInitStatus(
  workflowId: string,
): Promise<ArticleWorkflowStatus> {
  const data = await redis.get(STATUS_KEY(workflowId));

  if (data) {
    return JSON.parse(data as string) as ArticleWorkflowStatus;
  }

  // Return default not-started state
  const initial: ArticleWorkflowStatus = {
    workflowId,
    currentStep: 0,
    status: "not-started",
    steps: [],
  };
  return initial;
}

async function addStep(step: ArticleWorkflowStep) {
  // Special handling for step 1: Check if we're starting fresh or rerunning
  if (step.step === 1) {
    const existingStatus = await redis.get(STATUS_KEY(step.workflowId));

    if (existingStatus) {
      // Workflow already exists - this is a rerun, preserve other steps
      const status = JSON.parse(
        existingStatus as string,
      ) as ArticleWorkflowStatus;
      const existingIndex = status.steps.findIndex((s) => s.step === 1);

      status.currentStep = step.step;
      status.status = step.status;

      if (existingIndex !== -1) {
        status.steps[existingIndex] = step;
      } else {
        status.steps.unshift(step); // Add at beginning
      }

      await setStatus(status);
      return;
    }

    // No existing status - fresh workflow start
    const status: ArticleWorkflowStatus = {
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
    // Replace existing step
    status.steps[existingIndex] = step;
  } else {
    // Add new step
    status.steps.push(step);
  }

  await setStatus(status);
}

async function updateStep(step: ArticleWorkflowStep) {
  const status = await getStatus(step.workflowId);

  // Find the step by step number (handles re-runs and out-of-order cases)
  const stepIndex = status.steps.findIndex((s) => s.step === step.step);

  status.currentStep = step.step;
  status.status = step.status;

  if (stepIndex !== -1) {
    status.steps[stepIndex] = step;
  } else {
    // Step doesn't exist, add it
    status.steps.push(step);
  }

  await setStatus(status);
}

async function setStepData<T>(workflowId: string, stepNumber: number, data: T) {
  await withRetry(() =>
    redis.setex(
      STEP_DATA_KEY(workflowId, stepNumber),
      KEY_TTL_SECONDS,
      JSON.stringify(data),
    ),
  );
}

async function getStepData<T>(
  workflowId: string,
  stepNumber: number,
): Promise<T | null> {
  const data = await withRetry(() =>
    redis.get(STEP_DATA_KEY(workflowId, stepNumber)),
  );

  if (data) {
    return JSON.parse(data as string) as T;
  }

  return null;
}

async function hasStepData(
  workflowId: string,
  stepNumber: number,
): Promise<boolean> {
  const data = await redis.exists(STEP_DATA_KEY(workflowId, stepNumber));
  return !!data;
}

async function setMetadata(workflowId: string, metadata: WorkflowMetadataDto) {
  await redis.setex(
    METADATA_KEY(workflowId),
    KEY_TTL_SECONDS,
    JSON.stringify(metadata),
  );

  // Create all context files for this workflow when metadata is saved.
  // These are secondary to the core metadata save — log failures but don't throw.
  try {
    const { ContextRepository } = await import("../context");
    const { ensureDefaultContexts } = await import("../context/defaults");
    const { PromptRepository } = await import("../prompts");

    await ensureDefaultContexts(workflowId);

    await ContextRepository.setArticleData(workflowId, {
      title: metadata.title,
      description: metadata.description,
      keywords: metadata.keywords,
      tags: metadata.tags,
      articleStructure: metadata.articleStructure,
    });

    await PromptRepository.ensureDefaults(workflowId);
  } catch (e) {
    console.warn("[DB] Context/prompt setup failed", {
      workflowId,
      step: "ensureDefaults",
      error: (e as Error).message,
    });
  }
}

async function getMetadata(workflowId: string): Promise<WorkflowMetadataDto> {
  const data = await redis.get(METADATA_KEY(workflowId));

  if (data) {
    return JSON.parse(data as string) as WorkflowMetadataDto;
  }

  throw new Error(`Metadata for workflow (${workflowId}) not found`);
}

async function listRecentWorkflows(limit = 20) {
  const results: Array<{
    workflowId: string;
    status: string;
    currentStep: number;
    stepCount: number;
    title?: string;
    topic?: string;
  }> = [];

  // SCAN for article status keys (pattern: article:ncl-*)
  // Exclude data/metadata/context/prompt sub-keys
  let cursor = 0;
  do {
    const result = await redis.scan(
      cursor,
      "MATCH",
      "article:ncl-*",
      "COUNT",
      200,
    );
    const [nextCursor, keys] = result as unknown as [number, string[]];
    cursor = Number(nextCursor);
    const filteredKeys = keys.filter(
      (key) => !/:data:|:metadata|:context:|:prompt:|:studio:/.test(key),
    );
    // Parallelize Redis GETs within each SCAN batch
    const rawValues = await Promise.all(
      filteredKeys.map((key) => redis.get(key).then((raw) => ({ key, raw }))),
    );
    for (const { key, raw } of rawValues) {
      if (!raw) continue;
      const parsed = JSON.parse(raw as string);
      results.push({
        workflowId: parsed.workflowId ?? key.replace("article:", ""),
        status: parsed.status ?? "unknown",
        currentStep: parsed.currentStep ?? 0,
        stepCount: parsed.steps?.length ?? 0,
      });
    }
  } while (cursor !== 0);

  // Sort by workflowId descending (ncl- IDs contain timestamp)
  results.sort((a, b) => b.workflowId.localeCompare(a.workflowId));

  // Enrich top results with metadata in parallel
  const limited = results.slice(0, limit);
  await Promise.all(
    limited.map(async (wf) => {
      try {
        const meta = await getMetadata(wf.workflowId);
        wf.title = meta.title;
        wf.topic = meta.topic;
      } catch {
        // No metadata available
      }
    }),
  );

  return limited;
}

// Per-model step data functions
async function setModelStepData<T>(
  workflowId: string,
  stepNumber: number,
  modelKey: string,
  data: T,
) {
  await redis.setex(
    MODEL_STEP_DATA_KEY(workflowId, stepNumber, modelKey),
    KEY_TTL_SECONDS,
    JSON.stringify(data),
  );
}

async function getModelStepData<T>(
  workflowId: string,
  stepNumber: number,
  modelKey: string,
): Promise<T> {
  const data = await redis.get(
    MODEL_STEP_DATA_KEY(workflowId, stepNumber, modelKey),
  );

  if (data) {
    return JSON.parse(data as string) as T;
  }

  throw new Error(
    `Model step data ( ${workflowId} / ${stepNumber} / ${modelKey} ) not found`,
  );
}

async function hasModelStepData(
  workflowId: string,
  stepNumber: number,
  modelKey: string,
): Promise<boolean> {
  return !!(await redis.exists(
    MODEL_STEP_DATA_KEY(workflowId, stepNumber, modelKey),
  ));
}

async function getAllModelStepData<T>(
  workflowId: string,
  stepNumber: number,
  modelKeys: string[],
): Promise<Record<string, T | null>> {
  const result: Record<string, T | null> = {};

  for (const modelKey of modelKeys) {
    try {
      result[modelKey] = await getModelStepData<T>(
        workflowId,
        stepNumber,
        modelKey,
      );
    } catch {
      result[modelKey] = null;
    }
  }

  return result;
}

/**
 * Clear cached data for a specific step.
 * Also clears model-specific data for steps that have it (4, 5).
 */
async function clearStepData(
  workflowId: string,
  stepNumber: number,
): Promise<void> {
  // Clear main step data
  await redis.del(STEP_DATA_KEY(workflowId, stepNumber));

  // For any step that may have model-specific keys, scan and delete
  const pattern = `article:${workflowId}:data:${stepNumber}:*`;
  let cursor = 0;
  do {
    const result = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
    const [nextCursor, keys] = result as unknown as [number, string[]];
    cursor = Number(nextCursor);
    if (keys && keys.length > 0) {
      // Chunk deletes to avoid unbounded variadic spread
      for (let i = 0; i < keys.length; i += 100) {
        await redis.del(...keys.slice(i, i + 100));
      }
    }
  } while (cursor !== 0);
}

/**
 * Clear cached data for all steps after startStep (exclusive).
 * Used for cascade reruns.
 */
async function clearDownstreamData(
  workflowId: string,
  startStep: number,
  totalSteps = 7,
): Promise<void> {
  for (let step = startStep + 1; step <= totalSteps; step++) {
    await clearStepData(workflowId, step);
  }
}
