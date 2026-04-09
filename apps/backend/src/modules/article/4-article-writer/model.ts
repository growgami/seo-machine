import type { StepDataBase } from "../utils";

import { MODEL_REGISTRY } from "../../../ai/consts";
import type { Step4AuditTrail } from "./audit";

// Active models for Step 4 - Dynamically filtered by 'active' field
// Models are active by default (active: undefined or active: true)
// Set active: false in MODEL_REGISTRY to disable a model
export const ACTIVE_MODELS = (
  Object.keys(MODEL_REGISTRY) as Array<keyof typeof MODEL_REGISTRY>
).filter((key) => MODEL_REGISTRY[key].active !== false);

export type ModelKey = (typeof ACTIVE_MODELS)[number];

// Backward compatibility
export const MODEL_KEYS = ACTIVE_MODELS;

// Step-specific payload
interface ArticleWriterPayload {
  article: string;
  /** Audit trail for transparency (optional for backward compatibility) */
  audit?: Step4AuditTrail;
}

export type ArticleWriterData = StepDataBase<ArticleWriterPayload>;

// Re-export for backward compatibility (used by article-writer service)
export interface WritingPlanData {
  data: {
    structure: string;
  };
}

export interface MultiModelArticleWriterData {
  models: Record<ModelKey, ArticleWriterData | null>;
  modelStatuses: Record<ModelKey, "pending" | "running" | "complete" | "error">;
}

export interface CompletionTracker {
  succeeded: Set<ModelKey>;
  failed: Set<ModelKey>;
  stepCompleted: boolean;
}

export interface RunOptions {
  skipCache?: boolean;
  userId?: string;
  abortSignal?: AbortSignal;
}
