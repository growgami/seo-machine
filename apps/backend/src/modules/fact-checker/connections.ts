import { createHeartbeatPayload } from "@seo-machine/ws/core";

/**
 * Event envelope sent to fact checker WebSocket clients.
 */
export interface FactCheckerEvent {
  type:
    | "status"
    | "progress"
    | "extraction"
    | "verification"
    | "complete"
    | "error"
    | "heartbeat";
  runId: string;
  payload: unknown;
}

/**
 * Minimal socket interface for fact checker WS connections.
 */
export type FactCheckerSocket = {
  send(data: unknown): void;
};

const runConnections = new Map<string, Set<FactCheckerSocket>>();
const heartbeatIntervals = new Map<string, ReturnType<typeof setInterval>>();
const runningAbortControllers = new Map<string, AbortController>();

/** Heartbeat interval in ms (30 seconds) */
const HEARTBEAT_INTERVAL_MS = 30_000;

export const FactCheckerWS = {
  add,
  remove,
  broadcast,
  registerRun,
  getAbortSignal,
  abort,
  cleanupRun,
  isRunning,
  stats,
};

function stats(): { activeConnections: number; runs: string[] } {
  let activeConnections = 0;
  for (const connections of runConnections.values()) {
    activeConnections += connections.size;
  }
  return {
    activeConnections,
    runs: Array.from(runConnections.keys()),
  };
}

function add(runId: string, ws: FactCheckerSocket): void {
  const isFirstClient = !runConnections.has(runId);

  if (isFirstClient) {
    runConnections.set(runId, new Set());
  }

  const connections = runConnections.get(runId);
  if (connections) {
    connections.add(ws);
  }

  // Start heartbeat when first client connects
  if (isFirstClient) {
    startHeartbeat(runId);
  }
}

function remove(runId: string, ws: FactCheckerSocket): void {
  const connections = runConnections.get(runId);
  if (connections) {
    connections.delete(ws);
    if (connections.size === 0) {
      runConnections.delete(runId);
      stopHeartbeat(runId);
    }
  }
}

/**
 * Start emitting heartbeat events for a run.
 */
function startHeartbeat(runId: string): void {
  if (heartbeatIntervals.has(runId)) return;

  const interval = setInterval(() => {
    broadcast(runId, {
      type: "heartbeat",
      runId,
      payload: createHeartbeatPayload(),
    });
  }, HEARTBEAT_INTERVAL_MS);

  heartbeatIntervals.set(runId, interval);
}

/**
 * Stop emitting heartbeat events for a run.
 */
function stopHeartbeat(runId: string): void {
  const interval = heartbeatIntervals.get(runId);
  if (interval) {
    clearInterval(interval);
    heartbeatIntervals.delete(runId);
  }
}

/**
 * Broadcast a fact checker event to all connected clients for a given runId.
 */
function broadcast(runId: string, event: FactCheckerEvent): void {
  const connections = runConnections.get(runId);
  if (connections) {
    const dead: FactCheckerSocket[] = [];
    for (const conn of connections) {
      try {
        conn.send(event);
      } catch {
        dead.push(conn);
      }
    }
    for (const conn of dead) {
      connections.delete(conn);
    }
  }
}

/**
 * Register a new fact check run with its own abort controller.
 */
function registerRun(runId: string): void {
  const controller = new AbortController();
  runningAbortControllers.set(runId, controller);
}

/**
 * Get the abort signal for a running fact check.
 */
function getAbortSignal(runId: string): AbortSignal | undefined {
  return runningAbortControllers.get(runId)?.signal;
}

/**
 * Abort a running fact check.
 */
function abort(runId: string): boolean {
  const controller = runningAbortControllers.get(runId);
  if (controller) {
    controller.abort();
    runningAbortControllers.delete(runId);
    return true;
  }
  return false;
}

/**
 * Clean up all resources for a completed/failed run.
 */
function cleanupRun(runId: string): void {
  runningAbortControllers.delete(runId);
}

/**
 * Check if a run is currently active (has an abort controller).
 */
function isRunning(runId: string): boolean {
  return runningAbortControllers.has(runId);
}
