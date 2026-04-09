import type {
  BaseEvent,
  HeartbeatPayload,
  PublisherAssetPlanPayload,
  PublisherAssetUploadedPayload,
  PublisherDraftCreatedPayload,
  PublisherFailedPayload,
  ResearchProgressPayload,
  StepProgressPayload,
  StepStatus,
  StepUpdatePayload,
  StreamChannel,
  StreamDeltaPayload,
  StreamEndPayload,
  StreamStartPayload,
} from "../../protocol/events";
import type { ArticleWorkflowState } from "./types";

import { createEnvelope, type WsEnvelope } from "../../protocol/envelope";

// ─── Article-Specific Events ────────────────────────────

/**
 * Full workflow state event (sent on connect/reconnect).
 */
export type ArticleWorkflowStateEvent = WsEnvelope<
  "workflow.state",
  ArticleWorkflowState
>;

/**
 * Union of all article workflow events.
 */
export type ArticleEvent = ArticleWorkflowStateEvent | BaseEvent;

// ─── Event Factories ────────────────────────────────────

/**
 * Create a workflow state event.
 */
export function createWorkflowStateEvent(
  state: ArticleWorkflowState,
): ArticleWorkflowStateEvent {
  return createEnvelope("workflow.state", state);
}

/**
 * Create a step update event.
 */
export function createStepUpdate(
  payload: StepUpdatePayload,
): WsEnvelope<"step.update", StepUpdatePayload> {
  return createEnvelope("step.update", payload);
}

/**
 * Create a step progress event.
 */
export function createStepProgress(
  payload: StepProgressPayload,
): WsEnvelope<"step.progress", StepProgressPayload> {
  return createEnvelope("step.progress", payload);
}

/**
 * Create a stream start event.
 */
export function createStreamStart(
  payload: StreamStartPayload,
): WsEnvelope<"stream.start", StreamStartPayload> {
  return createEnvelope("stream.start", payload);
}

/**
 * Create a stream delta event.
 */
export function createStreamDelta(
  payload: StreamDeltaPayload,
): WsEnvelope<"stream.delta", StreamDeltaPayload> {
  return createEnvelope("stream.delta", payload);
}

/**
 * Create a stream end event.
 */
export function createStreamEnd(
  payload: StreamEndPayload,
): WsEnvelope<"stream.end", StreamEndPayload> {
  return createEnvelope("stream.end", payload);
}

/**
 * Create a heartbeat event.
 */
export function createHeartbeat(): WsEnvelope<"heartbeat", HeartbeatPayload> {
  return createEnvelope("heartbeat", { ts: Date.now() });
}

/**
 * Create a research progress event.
 */
export function createResearchProgress(
  payload: ResearchProgressPayload,
): WsEnvelope<"research.progress", ResearchProgressPayload> {
  return createEnvelope("research.progress", payload);
}

export function createPublisherAssetPlan(
  payload: PublisherAssetPlanPayload,
): WsEnvelope<"publisher.asset-plan", PublisherAssetPlanPayload> {
  return createEnvelope("publisher.asset-plan", payload);
}

export function createPublisherAssetUploaded(
  payload: PublisherAssetUploadedPayload,
): WsEnvelope<"publisher.asset-uploaded", PublisherAssetUploadedPayload> {
  return createEnvelope("publisher.asset-uploaded", payload);
}

export function createPublisherDraftCreated(
  payload: PublisherDraftCreatedPayload,
): WsEnvelope<"publisher.draft-created", PublisherDraftCreatedPayload> {
  return createEnvelope("publisher.draft-created", payload);
}

export function createPublisherFailed(
  payload: PublisherFailedPayload,
): WsEnvelope<"publisher.failed", PublisherFailedPayload> {
  return createEnvelope("publisher.failed", payload);
}

// ─── Convenience Builders ───────────────────────────────

/**
 * Create a step update with common defaults.
 */
export function buildStepUpdate(
  workflowId: string,
  stepPath: string,
  status: StepStatus,
  message: string,
  meta?: Record<string, unknown>,
): WsEnvelope<"step.update", StepUpdatePayload> {
  return createStepUpdate({
    workflowId,
    stepPath,
    status,
    message,
    meta,
  });
}

/**
 * Create a stream delta with common defaults.
 */
export function buildStreamDelta(
  workflowId: string,
  stepPath: string,
  channel: StreamChannel,
  token: string,
): WsEnvelope<"stream.delta", StreamDeltaPayload> {
  return createStreamDelta({
    workflowId,
    stepPath,
    channel,
    token,
  });
}
