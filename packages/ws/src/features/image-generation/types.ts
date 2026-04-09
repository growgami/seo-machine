import type { StepStatus, WorkflowStatus } from "../../protocol/events";

// ─── Workflow Metadata ──────────────────────────────────

/**
 * Image generation workflow metadata.
 */
export interface ImageGenerationWorkflowMetadata {
  title: string;
  description: string;
  variationCount: number;
  imagesPerDescription: number;
  userId?: string;
}

// ─── Step Definitions ───────────────────────────────────

/**
 * Image generation workflow step definition.
 */
export interface ImageGenerationStepDefinition {
  id: string;
  name: string;
  step: number;
  description: string;
}

/**
 * Canonical step definitions for image generation workflow.
 * Source of truth for both backend and frontend.
 */
export const IMAGE_GENERATION_STEPS: readonly ImageGenerationStepDefinition[] =
  [
    {
      id: "description-generator",
      step: 1,
      name: "Description Generator",
      description: "Generating visual descriptions for the article.",
    },
    {
      id: "image-generator",
      step: 2,
      name: "Image Generator",
      description: "Generating images from descriptions.",
    },
    {
      id: "watermark-removal",
      step: 3,
      name: "Watermark Removal",
      description: "Processing images for watermark removal.",
    },
  ] as const;

/**
 * Map step number to step ID.
 */
export const STEP_ID_BY_NUMBER: Record<number, string> = Object.fromEntries(
  IMAGE_GENERATION_STEPS.map((s) => [s.step, s.id]),
);

/**
 * Map step ID to step number.
 */
export const STEP_NUMBER_BY_ID: Record<string, number> = Object.fromEntries(
  IMAGE_GENERATION_STEPS.map((s) => [s.id, s.step]),
);

// ─── Step State ─────────────────────────────────────────

/**
 * Runtime state for a single step.
 */
export interface ImageGenerationStepState {
  stepPath: string;
  status: StepStatus;
  message: string;
  progress?: number;
  meta?: Record<string, unknown>;
}

// ─── Workflow State ─────────────────────────────────────

/**
 * Full workflow state snapshot.
 * Sent on connect and after major state changes.
 */
export interface ImageGenerationWorkflowState {
  workflowId: string;
  status: WorkflowStatus;
  metadata?: ImageGenerationWorkflowMetadata;
  /** Flat map of stepPath → state for all steps */
  steps: Record<string, ImageGenerationStepState>;
}

// ─── Generated Content Types ────────────────────────────

/**
 * Generated description from Step 1.
 */
export interface GeneratedDescription {
  index: number;
  description: string;
}

/**
 * Generated image from Step 2.
 */
export interface GeneratedImage {
  descriptionIndex: number;
  imageIndex: number;
  url: string;
  publicId: string;
}
