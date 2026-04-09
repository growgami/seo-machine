/**
 * Connection state machine states.
 * Represents the lifecycle of a WebSocket connection.
 */
export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "closed";

/**
 * Connection state transition events.
 */
export type ConnectionEvent =
  | { type: "CONNECT" }
  | { type: "OPEN" }
  | { type: "CLOSE"; reason?: string }
  | { type: "ERROR"; error: Error }
  | { type: "RECONNECT" };

/**
 * Transition the connection state based on an event.
 * Pure function for state machine logic.
 */
export function transitionState(
  state: ConnectionState,
  event: ConnectionEvent,
): ConnectionState {
  switch (state) {
    case "idle":
      if (event.type === "CONNECT") return "connecting";
      return state;

    case "connecting":
      if (event.type === "OPEN") return "connected";
      if (event.type === "ERROR" || event.type === "CLOSE") return "closed";
      return state;

    case "connected":
      if (event.type === "CLOSE" || event.type === "ERROR") return "closed";
      return state;

    case "reconnecting":
      if (event.type === "OPEN") return "connected";
      if (event.type === "ERROR" || event.type === "CLOSE") return "closed";
      return state;

    case "closed":
      if (event.type === "RECONNECT") return "reconnecting";
      if (event.type === "CONNECT") return "connecting";
      return state;

    default:
      return state;
  }
}
