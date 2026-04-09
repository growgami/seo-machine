"use client";

import type { ConnectionState } from "@seo-machine/ws/core";
import type { EdenWebSocket } from "@/lib/ws/useEdenWebSocket";
import { useCallback, useEffect, useRef } from "react";

import { api } from "@/lib/eden/client";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import { useEdenWebSocket } from "@/lib/ws/useEdenWebSocket";
import { useWorkflowStore } from "@/stores/workflow-store";

import type { WorkflowCommand } from "./useWorkflowConnection";

function createPreviewSocket(): EdenWebSocket<WorkflowCommand, unknown> {
  const subscribers: Array<(message: { data: unknown }) => void> = [];
  const listeners: Record<
    "open" | "close" | "error",
    Array<(data?: unknown) => void>
  > = {
    open: [],
    close: [],
    error: [],
  };

  setTimeout(() => {
    listeners.open.forEach((listener) => {
      listener();
    });
  }, 0);

  return {
    send: () => undefined,
    close: () => {
      listeners.close.forEach((listener) => {
        listener();
      });
    },
    subscribe: (callback: (message: { data: unknown }) => void) => {
      subscribers.push(callback);
    },
    on: (
      event: "open" | "close" | "error",
      callback: (data?: unknown) => void,
    ) => {
      listeners[event].push(callback);
    },
  };
}

interface UseWebSocketLifecycleOptions {
  workflowIdRef: React.MutableRefObject<string>;
  onEvent: (data: unknown) => void;
}

interface UseWebSocketLifecycleReturn {
  send: (command: WorkflowCommand) => void;
  connect: () => void;
  connectionState: ConnectionState;
}

export function useWebSocketLifecycle({
  workflowIdRef,
  onEvent,
}: UseWebSocketLifecycleOptions): UseWebSocketLifecycleReturn {
  const hasConnectedRef = useRef(false);

  const handleStateChange = useCallback((state: ConnectionState) => {
    useWorkflowStore.getState().setConnectionState(state);
  }, []);

  const {
    state: connectionState,
    send,
    connect,
  } = useEdenWebSocket<unknown, WorkflowCommand>({
    subscribe: PREVIEW_MODE
      ? createPreviewSocket
      : api.article.workflow.subscribe,
    onEvent,
    onStateChange: handleStateChange,
    autoReconnect: true,
    maxReconnectAttempts: 10,
    heartbeat: {
      intervalMs: 30000,
      timeoutMs: 60000,
    },
  });

  // Send connect command when connection is established
  useEffect(() => {
    if (connectionState === "connected" && !hasConnectedRef.current) {
      hasConnectedRef.current = true;
      send({ workflowId: workflowIdRef.current, command: "connect" });
    }
    if (connectionState === "closed" || connectionState === "idle") {
      hasConnectedRef.current = false;
    }
  }, [connectionState, send, workflowIdRef]);

  // Initialize connection on mount
  useEffect(() => {
    connect();
  }, [connect]);

  return { send, connect, connectionState };
}
