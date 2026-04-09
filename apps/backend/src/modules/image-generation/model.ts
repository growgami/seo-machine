import { t } from "elysia";

export type WorkflowSocket = {
  send(data: ImageGenerationWorkflowStep): void;
};

const status = t.Union([
  t.Literal("not-started"),
  t.Literal("pending"),
  t.Literal("running"),
  t.Literal("complete"),
  t.Literal("error"),
  t.Literal("cancelled"),
]);
export type Status = typeof status.static;

export const imageGenerationWorkflowMessage = t.Object({
  workflowId: t.String(),
  command: t.Union([
    t.Literal("connect"),
    t.Literal("start"),
    t.Literal("stop"),
  ]),
  params: t.Optional(
    t.Object({
      metadata: t.Optional(
        t.Object({
          title: t.String(),
          description: t.String(),
          variationCount: t.Number(),
          imagesPerDescription: t.Number(),
          userId: t.Optional(t.String()),
        }),
      ),
    }),
  ),
});

export type ImageGenerationWorkflowMessage =
  typeof imageGenerationWorkflowMessage.static;

export const imageGenerationWorkflowStep = t.Object({
  workflowId: t.String(),
  step: t.Number(),
  status: status,
  stepName: t.String(),
  message: t.String(),
  data: t.Optional(t.Unknown()),
});
export type ImageGenerationWorkflowStep =
  typeof imageGenerationWorkflowStep.static;

export const imageGenerationWorkflowStatus = t.Object({
  workflowId: t.String(),
  currentStep: t.Number(),
  status: status,
  steps: t.Array(imageGenerationWorkflowStep),
});
export type ImageGenerationWorkflowStatus =
  typeof imageGenerationWorkflowStatus.static;

export const WORKFLOW_STEPS = [
  {
    step: 1,
    name: "Description Generator",
    description: "Generating visual descriptions for the article.",
  },
  {
    step: 2,
    name: "Image Generator",
    description: "Generating images from descriptions.",
  },
  {
    step: 3,
    name: "Watermark Removal",
    description: "Processing images for watermark removal.",
  },
] as const;

// Types for step data
export interface ImageGenerationMetadata {
  title: string;
  description: string;
  variationCount: number;
  imagesPerDescription: number;
  userId?: string;
}

export interface GeneratedDescription {
  index: number;
  description: string;
}

export interface GeneratedImage {
  descriptionIndex: number;
  imageIndex: number;
  url: string;
  publicId: string;
}

export interface DescriptionGeneratorData {
  descriptions: GeneratedDescription[];
}

export interface ImageGeneratorData {
  images: GeneratedImage[];
}
