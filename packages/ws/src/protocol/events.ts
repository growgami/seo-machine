import type { WsEnvelope } from "./envelope";

// ─── Status Types ───────────────────────────────────────

/**
 * Step execution status.
 */
export type StepStatus =
  | "pending"
  | "running"
  | "complete"
  | "error"
  | "cancelled"
  | "skipped";

/**
 * Workflow-level status.
 */
export type WorkflowStatus =
  | "idle"
  | "running"
  | "complete"
  | "error"
  | "cancelled";

/**
 * Stream channel types.
 */
export type StreamChannel = "output" | "thinking";

// ─── Event Payloads ─────────────────────────────────────

/**
 * Heartbeat payload.
 */
export interface HeartbeatPayload {
  ts: number;
}

/**
 * Workflow status update payload.
 */
export interface WorkflowStatusPayload {
  workflowId: string;
  status: WorkflowStatus;
}

/**
 * Step update payload.
 */
export interface StepUpdatePayload {
  workflowId: string;
  /** Hierarchical step path, e.g., "4.GPT_4O.writer" */
  stepPath: string;
  status: StepStatus;
  message: string;
  /** Optional metadata (usage stats, timing, etc.) */
  meta?: Record<string, unknown>;
}

/**
 * Step progress payload (0-100).
 */
export interface StepProgressPayload {
  workflowId: string;
  stepPath: string;
  progress: number;
}

/**
 * Stream start payload.
 */
export interface StreamStartPayload {
  workflowId: string;
  stepPath: string;
  /** Which channels this step will emit */
  channels: StreamChannel[];
}

/**
 * Stream delta (token) payload.
 */
export interface StreamDeltaPayload {
  workflowId: string;
  stepPath: string;
  channel: StreamChannel;
  token: string;
}

/**
 * Stream end payload.
 */
export interface StreamEndPayload {
  workflowId: string;
  stepPath: string;
  channel: StreamChannel;
}

/**
 * Research progress payload (from Parallel AI SSE events).
 */
export interface ResearchProgressPayload {
  workflowId: string;
  stepPath: string; // "2.researcher"
  pagesRead: number | null;
  pagesConsidered: number | null;
  currentActivity: string | null; // Full URL or message
  progressMeter: number; // 0-100
}

export interface PublisherAssetPlanItem {
  kind: "hero" | "inline";
  title: string;
  description: string;
  altText: string;
  placementHeading?: string;
  aspectRatio: string;
  stylePreset: string;
}

export interface PublisherAssetPlanPayload {
  workflowId: string;
  stepPath: string;
  hero: PublisherAssetPlanItem;
  inline: PublisherAssetPlanItem[];
}

export interface PublisherAssetUploadedPayload {
  workflowId: string;
  stepPath: string;
  kind: "hero" | "inline";
  title: string;
  contentfulAssetId?: string;
  cloudinaryUrl?: string;
  placementHeading?: string;
}

export interface PublisherDraftCreatedPayload {
  workflowId: string;
  stepPath: string;
  entryId: string;
  editorUrl?: string;
}

export interface PublisherFailedPayload {
  workflowId: string;
  stepPath: string;
  message: string;
}

// ─── Event Types ────────────────────────────────────────

export type HeartbeatEvent = WsEnvelope<"heartbeat", HeartbeatPayload>;
export type WorkflowStatusEvent = WsEnvelope<
  "workflow.status",
  WorkflowStatusPayload
>;
export type StepUpdateEvent = WsEnvelope<"step.update", StepUpdatePayload>;
export type StepProgressEvent = WsEnvelope<
  "step.progress",
  StepProgressPayload
>;
export type StreamStartEvent = WsEnvelope<"stream.start", StreamStartPayload>;
export type StreamDeltaEvent = WsEnvelope<"stream.delta", StreamDeltaPayload>;
export type StreamEndEvent = WsEnvelope<"stream.end", StreamEndPayload>;
export type ResearchProgressEvent = WsEnvelope<
  "research.progress",
  ResearchProgressPayload
>;
export type PublisherAssetPlanEvent = WsEnvelope<
  "publisher.asset-plan",
  PublisherAssetPlanPayload
>;
export type PublisherAssetUploadedEvent = WsEnvelope<
  "publisher.asset-uploaded",
  PublisherAssetUploadedPayload
>;
export type PublisherDraftCreatedEvent = WsEnvelope<
  "publisher.draft-created",
  PublisherDraftCreatedPayload
>;
export type PublisherFailedEvent = WsEnvelope<
  "publisher.failed",
  PublisherFailedPayload
>;

/**
 * Union of all base events.
 * Feature-specific events extend this.
 */
export type BaseEvent =
  | HeartbeatEvent
  | WorkflowStatusEvent
  | StepUpdateEvent
  | StepProgressEvent
  | StreamStartEvent
  | StreamDeltaEvent
  | StreamEndEvent
  | ResearchProgressEvent
  | PublisherAssetPlanEvent
  | PublisherAssetUploadedEvent
  | PublisherDraftCreatedEvent
  | PublisherFailedEvent;

// ─── Event Type Guards ──────────────────────────────────

export function isHeartbeatEvent(event: BaseEvent): event is HeartbeatEvent {
  return event.type === "heartbeat";
}

export function isStepUpdateEvent(event: BaseEvent): event is StepUpdateEvent {
  return event.type === "step.update";
}

export function isStreamDeltaEvent(
  event: BaseEvent,
): event is StreamDeltaEvent {
  return event.type === "stream.delta";
}

export function isResearchProgressEvent(
  event: BaseEvent,
): event is ResearchProgressEvent {
  return event.type === "research.progress";
}
