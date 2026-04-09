/**
 * Protocol version for backward compatibility.
 */
export const PROTOCOL_VERSION = 1 as const;

/**
 * Versioned message envelope.
 * All WebSocket messages are wrapped in this structure.
 */
export interface WsEnvelope<TType extends string, TPayload> {
  /** Protocol version */
  v: typeof PROTOCOL_VERSION;
  /** Event type discriminator */
  type: TType;
  /** Event payload */
  payload: TPayload;
}

/**
 * Create a versioned envelope for an event.
 */
export function createEnvelope<TType extends string, TPayload>(
  type: TType,
  payload: TPayload,
): WsEnvelope<TType, TPayload> {
  return {
    v: PROTOCOL_VERSION,
    type,
    payload,
  };
}

/**
 * Type guard to check if a message is a valid envelope.
 */
export function isEnvelope(data: unknown): data is WsEnvelope<string, unknown> {
  return (
    typeof data === "object" &&
    data !== null &&
    "v" in data &&
    "type" in data &&
    "payload" in data &&
    (data as WsEnvelope<string, unknown>).v === PROTOCOL_VERSION
  );
}
