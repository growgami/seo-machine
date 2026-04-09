import type { StepDataBase } from "../utils";

// Step-specific payload
interface WritingPlanPayload {
  structure: string;
}

export type WritingPlanData = StepDataBase<WritingPlanPayload>;

export interface RunWritingPlanParams {
  workflowId: string;
  title: string;
  keywords: string;
  researchReport: string;
  contentGuidelines: string;
}
