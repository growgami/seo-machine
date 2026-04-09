export interface PipelineConfig {
  mode: "full" | "partial";
  startStep: number;
  publishTarget: "contentful" | "google-docs" | "both" | "none";
  approvalGates: number[]; // Default: [0, 6] (after keyword selection, after review)
  batchKeywords?: string[];
}

export type PipelineStatus =
  | "pending"
  | "running"
  | "paused"
  | "complete"
  | "error"
  | "cancelled";

export interface PipelineState {
  pipelineId: string;
  config: PipelineConfig;
  status: PipelineStatus;
  currentStep: number;
  workflowId?: string;
  keywordTargetId?: string;
  results: Record<string, unknown>;
  startedAt: string;
  updatedAt: string;
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  mode: "full",
  startStep: 0,
  publishTarget: "contentful",
  approvalGates: [0, 6],
};
