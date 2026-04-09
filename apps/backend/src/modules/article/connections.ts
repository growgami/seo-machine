import type { ArticleEvent } from "@seo-machine/ws/features/article";
import type { WorkflowSocket } from "./model";
import { createHeartbeatPayload } from "@seo-machine/ws/core";

const workflowConnections = new Map<string, Set<WorkflowSocket>>();
const heartbeatIntervals = new Map<string, ReturnType<typeof setInterval>>();

/** Heartbeat interval in ms (30 seconds) */
const HEARTBEAT_INTERVAL_MS = 30_000;

export const ArticleWS = {
  add,
  remove,
  broadcastEvent,
  stats,
};

function stats(): { activeConnections: number; workflows: string[] } {
  let activeConnections = 0;
  for (const connections of workflowConnections.values()) {
    activeConnections += connections.size;
  }
  return {
    activeConnections,
    workflows: Array.from(workflowConnections.keys()),
  };
}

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
      // Stop heartbeat when last client disconnects
      stopHeartbeat(workflowId);
    }
  }
}

/**
 * Start emitting heartbeat events for a workflow.
 */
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

/**
 * Stop emitting heartbeat events for a workflow.
 */
function stopHeartbeat(workflowId: string): void {
  const interval = heartbeatIntervals.get(workflowId);
  if (interval) {
    clearInterval(interval);
    heartbeatIntervals.delete(workflowId);
  }
}

/**
 * Broadcast a v1 protocol event.
 */
function broadcastEvent(workflowId: string, event: ArticleEvent): void {
  const connections = workflowConnections.get(workflowId);
  if (connections) {
    const dead: WorkflowSocket[] = [];
    for (const ws of connections) {
      try {
        (ws as { send: (data: unknown) => void }).send(event);
      } catch {
        // Any send failure means the connection is dead
        dead.push(ws);
      }
    }
    // Clean up dead connections after iteration (no Set mutation during iteration)
    for (const ws of dead) {
      connections.delete(ws);
    }
    if (connections.size === 0) {
      workflowConnections.delete(workflowId);
      stopHeartbeat(workflowId);
    }
  }
}
