"use client";

import {
  type ConnectionState,
  calculateBackoff,
  checkHealth,
  createHeartbeatState,
  type HeartbeatConfig,
  type HeartbeatState,
  recordHeartbeat,
} from "@seo-machine/ws/core";
import { useCallback, useEffect, useRef, useState } from "react";

/** Health check interval in ms (5 seconds) */
const HEALTH_CHECK_INTERVAL_MS = 5_000;

/**
 * Generic type for Eden WebSocket subscription.
 * This matches the return type of `api.*.subscribe()`.
 */
export interface EdenWebSocket<TCommand, TEvent> {
  send: (data: TCommand) => void;
  close: () => void;
  subscribe: (callback: (message: { data: TEvent }) => void) => void;
  on: (
    event: "open" | "close" | "error",
    callback: (data?: unknown) => void,
  ) => void;
}

export interface UseEdenWebSocketOptions<TEvent, TCommand> {
  /** Factory function that creates an Eden WebSocket subscription */
  subscribe: () => EdenWebSocket<TCommand, TEvent>;
  /** Callback when an event is received */
  onEvent?: (event: TEvent) => void;
  /** Callback when connection state changes */
  onStateChange?: (state: ConnectionState) => void;
  /** Enable automatic reconnection (default: true) */
  autoReconnect?: boolean;
  /** Maximum reconnection attempts (default: 10) */
  maxReconnectAttempts?: number;
  /** Heartbeat configuration */
  heartbeat?: HeartbeatConfig;
}

export interface UseEdenWebSocketReturn<TCommand> {
  /** Current connection state */
  state: ConnectionState;
  /** Send a command to the server */
  send: (command: TCommand) => void;
  /** Manually connect */
  connect: () => void;
  /** Manually disconnect */
  disconnect: () => void;
}

/**
 * Eden WebSocket hook with automatic reconnection, heartbeat monitoring, and state management.
 * Wraps Eden Treaty's subscribe() to add connection health tracking.
 */
export function useEdenWebSocket<TEvent, TCommand>(
  options: UseEdenWebSocketOptions<TEvent, TCommand>,
): UseEdenWebSocketReturn<TCommand> {
  const {
    subscribe,
    onEvent,
    onStateChange,
    autoReconnect = true,
    maxReconnectAttempts = 10,
    heartbeat: heartbeatConfig,
  } = options;

  const [state, setState] = useState<ConnectionState>("idle");
  const wsRef = useRef<EdenWebSocket<TCommand, TEvent> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const isReconnectingRef = useRef(false);
  const isDisconnectingRef = useRef(false);

  // Heartbeat monitoring state
  const heartbeatStateRef = useRef<HeartbeatState>(createHeartbeatState());
  const healthCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const isVisibleRef = useRef(true);

  // Socket ID to prevent stale socket handlers
  const socketIdRef = useRef(0);

  // Stable refs for callbacks
  const subscribeRef = useRef(subscribe);
  const onEventRef = useRef(onEvent);
  const onStateChangeRef = useRef(onStateChange);
  subscribeRef.current = subscribe;
  onEventRef.current = onEvent;
  onStateChangeRef.current = onStateChange;

  const updateState = useCallback((newState: ConnectionState) => {
    setState(newState);
    onStateChangeRef.current?.(newState);
  }, []);

  // Start health check interval
  const startHealthCheck = useCallback(() => {
    if (healthCheckIntervalRef.current) return;

    healthCheckIntervalRef.current = setInterval(() => {
      // Skip health check if tab is hidden
      if (!isVisibleRef.current) return;

      const newState = checkHealth(heartbeatStateRef.current, heartbeatConfig);
      heartbeatStateRef.current = newState;

      if (!newState.isHealthy) {
        console.warn("[WS] Connection stale, initiating reconnect");
        // Close current socket to trigger reconnection
        if (wsRef.current) {
          wsRef.current.close();
        }
      }
    }, HEALTH_CHECK_INTERVAL_MS);
  }, [heartbeatConfig]);

  // Stop health check interval
  const stopHealthCheck = useCallback(() => {
    if (healthCheckIntervalRef.current) {
      clearInterval(healthCheckIntervalRef.current);
      healthCheckIntervalRef.current = null;
    }
  }, []);

  // Initiate reconnection (with deduplication)
  const initiateReconnect = useCallback(() => {
    if (isReconnectingRef.current) return;
    if (isDisconnectingRef.current) return;
    if (reconnectAttemptRef.current >= maxReconnectAttempts) return;

    isReconnectingRef.current = true;

    const delay = calculateBackoff(reconnectAttemptRef.current);
    reconnectAttemptRef.current++;

    updateState("reconnecting");
    reconnectTimeoutRef.current = setTimeout(() => {
      isReconnectingRef.current = false;
      socketIdRef.current++;
      connectInternal();
    }, delay);
  }, [maxReconnectAttempts, updateState]);

  // Internal connect (creates new subscription)
  const connectInternal = useCallback(() => {
    updateState("connecting");

    const ws = subscribeRef.current();
    const mySocketId = socketIdRef.current;
    wsRef.current = ws;

    ws.on("open", () => {
      if (mySocketId !== socketIdRef.current) return; // Stale socket

      reconnectAttemptRef.current = 0;
      isReconnectingRef.current = false;

      // Reset heartbeat state on fresh connection
      heartbeatStateRef.current = createHeartbeatState();

      updateState("connected");
      startHealthCheck();
    });

    ws.subscribe((message) => {
      if (mySocketId !== socketIdRef.current) return; // Stale socket

      // Update heartbeat on ANY message (more robust than just heartbeat events)
      heartbeatStateRef.current = recordHeartbeat(heartbeatStateRef.current);

      onEventRef.current?.(message.data);
    });

    ws.on("close", () => {
      if (mySocketId !== socketIdRef.current) return; // Stale socket

      wsRef.current = null;
      stopHealthCheck();
      updateState("closed");

      // Attempt reconnection (unless intentionally disconnecting)
      if (
        autoReconnect &&
        !isDisconnectingRef.current &&
        reconnectAttemptRef.current < maxReconnectAttempts
      ) {
        initiateReconnect();
      }
    });

    ws.on("error", (err) => {
      // Keep this as warning to avoid noisy error overlays when backend is temporarily unavailable.
      console.warn("[WS] Error:", err);
      // Error handling is done in onclose
    });
  }, [
    autoReconnect,
    maxReconnectAttempts,
    updateState,
    startHealthCheck,
    stopHealthCheck,
    initiateReconnect,
  ]);

  const connect = useCallback(() => {
    // Reset disconnecting flag
    isDisconnectingRef.current = false;

    // Clean up existing connection
    if (wsRef.current) {
      wsRef.current.close();
    }
    socketIdRef.current++;
    connectInternal();
  }, [connectInternal]);

  const disconnect = useCallback(() => {
    // Set flag to prevent auto-reconnect
    isDisconnectingRef.current = true;

    // Clear reconnection timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    isReconnectingRef.current = false;
    reconnectAttemptRef.current = maxReconnectAttempts;

    stopHealthCheck();

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    updateState("closed");
  }, [maxReconnectAttempts, updateState, stopHealthCheck]);

  const send = useCallback((command: TCommand) => {
    if (wsRef.current) {
      wsRef.current.send(command);
    } else {
      console.warn("[WS] Not connected, cannot send:", command);
    }
  }, []);

  // Visibility API: pause/resume health monitoring when tab visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isVisible = document.visibilityState === "visible";
      isVisibleRef.current = isVisible;

      if (isVisible && state === "connected") {
        // Force immediate health check when tab becomes visible
        const newState = checkHealth(
          heartbeatStateRef.current,
          heartbeatConfig,
        );
        heartbeatStateRef.current = newState;

        if (!newState.isHealthy) {
          console.warn("[WS] Connection stale after tab restore, reconnecting");
          if (wsRef.current) {
            wsRef.current.close();
          }
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [state, heartbeatConfig]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (healthCheckIntervalRef.current) {
        clearInterval(healthCheckIntervalRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return {
    state,
    send,
    connect,
    disconnect,
  };
}
