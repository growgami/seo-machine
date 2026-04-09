/**
 * Configuration for heartbeat monitoring.
 */
export interface HeartbeatConfig {
  /** Interval between heartbeat checks in milliseconds (default: 30000) */
  intervalMs?: number;
  /** Timeout before considering connection dead in milliseconds (default: 60000) */
  timeoutMs?: number;
}

const DEFAULT_CONFIG: Required<HeartbeatConfig> = {
  intervalMs: 30000,
  timeoutMs: 60000,
};

/**
 * Heartbeat monitor state.
 */
export interface HeartbeatState {
  lastHeartbeat: number;
  isHealthy: boolean;
}

/**
 * Create initial heartbeat state.
 */
export function createHeartbeatState(): HeartbeatState {
  return {
    lastHeartbeat: Date.now(),
    isHealthy: true,
  };
}

/**
 * Record a heartbeat received from the server.
 */
export function recordHeartbeat(state: HeartbeatState): HeartbeatState {
  return {
    lastHeartbeat: Date.now(),
    isHealthy: true,
  };
}

/**
 * Check if the connection is still healthy based on heartbeat timeout.
 */
export function checkHealth(
  state: HeartbeatState,
  config?: HeartbeatConfig,
): HeartbeatState {
  const { timeoutMs } = { ...DEFAULT_CONFIG, ...config };
  const elapsed = Date.now() - state.lastHeartbeat;
  const isHealthy = elapsed < timeoutMs;

  return {
    ...state,
    isHealthy,
  };
}

/**
 * Create a heartbeat timestamp for sending.
 */
export function createHeartbeatPayload(): { ts: number } {
  return { ts: Date.now() };
}
