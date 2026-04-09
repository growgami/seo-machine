import { createHeartbeatPayload } from "@seo-machine/ws/core";

import type { ImageGenerationWorkflowStep, WorkflowSocket } from "./model";

const workflowConnections = new Map<string, Set<WorkflowSocket>>();
const heartbeatIntervals = new Map<string, ReturnType<typeof setInterval>>();

/** Heartbeat interval in ms (30 seconds) */
const HEARTBEAT_INTERVAL_MS = 30_000;

export const ImageGenerationWS = {
  add,
  remove,
  broadcast,
  broadcastEvent,
};

function add(workflowId: string, ws: WorkflowSocket): void {
  const isFirstClient = !workflowConnections.has(workflowId);

  if (isFirstClient) {
    workflowConnections.set(workflowId, new Set());
  }

  const connections = workflowConnections.get(workflowId);
  if (connections) {
    connections.add(ws);
  }

  // Start heartbeat when first client connects
  if (isFirstClient) {
    startHeartbeat(workflowId);
  }
}

function remove(workflowId: string, ws: WorkflowSocket): void {
  const connections = workflowConnections.get(workflowId);
  if (connections) {
    connections.delete(ws);
    if (connections.size === 0) {
      workflowConnections.delete(workflowId);
      stopHeartbeat(workflowId);
    }
  }
}

function startHeartbeat(workflowId: string): void {
  if (heartbeatIntervals.has(workflowId)) return;

  const interval = setInterval(() => {
    broadcastEvent(workflowId, {
      v: 1 as const,
      type: "heartbeat" as const,
      payload: createHeartbeatPayload(),
    });
  }, HEARTBEAT_INTERVAL_MS);

  heartbeatIntervals.set(workflowId, interval);
}

function stopHeartbeat(workflowId: string): void {
  const interval = heartbeatIntervals.get(workflowId);
  if (interval) {
    clearInterval(interval);
    heartbeatIntervals.delete(workflowId);
  }
}

/**
 * Broadcast a workflow step update (legacy format).
 */
function broadcast(
  workflowId: string,
  step: ImageGenerationWorkflowStep,
): void {
  const connections = workflowConnections.get(workflowId);
  if (connections) {
    const dead: WorkflowSocket[] = [];
    for (const ws of connections) {
      try {
        ws.send(step);
      } catch {
        dead.push(ws);
      }
    }
    for (const ws of dead) {
      connections.delete(ws);
    }
    if (connections.size === 0) {
      workflowConnections.delete(workflowId);
      stopHeartbeat(workflowId);
    }
  }
}

/**
 * Broadcast a v1 protocol event.
 */
function broadcastEvent(workflowId: string, event: unknown): void {
  const connections = workflowConnections.get(workflowId);
  if (connections) {
    const dead: WorkflowSocket[] = [];
    for (const ws of connections) {
      try {
        (ws as { send: (data: unknown) => void }).send(event);
      } catch {
        dead.push(ws);
      }
    }
    for (const ws of dead) {
      connections.delete(ws);
    }
    if (connections.size === 0) {
      workflowConnections.delete(workflowId);
      stopHeartbeat(workflowId);
    }
  }
}
