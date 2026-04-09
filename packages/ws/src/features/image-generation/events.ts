import type { BaseEvent, StepStatus } from "../../protocol/events";

import { createEnvelope, type WsEnvelope } from "../../protocol/envelope";
import type {
  GeneratedDescription,
  GeneratedImage,
  ImageGenerationWorkflowState,
} from "./types";

// ─── Image Generation Events ────────────────────────────

/**
 * Full workflow state event (sent on connect/reconnect).
 */
export type ImageGenerationWorkflowStateEvent = WsEnvelope<
  "workflow.state",
  ImageGenerationWorkflowState
>;

/**
 * Descriptions update event (sent when Step 1 completes).
 */
export type DescriptionsUpdateEvent = WsEnvelope<
  "descriptions.update",
  {
    workflowId: string;
    descriptions: GeneratedDescription[];
  }
>;

/**
 * Image generated event (sent when each image is created).
 */
export type ImageGeneratedEvent = WsEnvelope<
  "image.generated",
  {
    workflowId: string;
    image: GeneratedImage;
  }
>;

/**
 * Union of all image generation workflow events.
 */
export type ImageGenerationEvent =
  | ImageGenerationWorkflowStateEvent
  | DescriptionsUpdateEvent
  | ImageGeneratedEvent
  | BaseEvent;

// ─── Event Factories ────────────────────────────────────

/**
 * Create a workflow state event.
 */
export function createWorkflowStateEvent(
  state: ImageGenerationWorkflowState,
): ImageGenerationWorkflowStateEvent {
  return createEnvelope("workflow.state", state);
}

/**
 * Create a step update event.
 */
export function createStepUpdate(
  workflowId: string,
  stepPath: string,
  status: StepStatus,
  message: string,
  meta?: Record<string, unknown>,
): WsEnvelope<
  "step.update",
  {
    workflowId: string;
    stepPath: string;
    status: StepStatus;
    message: string;
    meta?: Record<string, unknown>;
  }
> {
  return createEnvelope("step.update", {
    workflowId,
    stepPath,
    status,
    message,
    meta,
  });
}

/**
 * Create a descriptions update event.
 */
export function createDescriptionsUpdate(
  workflowId: string,
  descriptions: GeneratedDescription[],
): DescriptionsUpdateEvent {
  return createEnvelope("descriptions.update", {
    workflowId,
    descriptions,
  });
}

/**
 * Create an image generated event.
 */
export function createImageGenerated(
  workflowId: string,
  image: GeneratedImage,
): ImageGeneratedEvent {
  return createEnvelope("image.generated", {
    workflowId,
    image,
  });
}
