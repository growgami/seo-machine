"use client";

import type { ConnectionState } from "@seo-machine/ws/core";
import { useCallback, useEffect, useRef } from "react";

import { api } from "@/lib/eden/client";
import { useEdenWebSocket } from "@/lib/ws/useEdenWebSocket";
import { useFactCheckStore } from "@/stores/fact-check-store";

import {
  updateFactCheckRunResults,
  updateFactCheckRunStatus,
} from "../../app/(main)/fact-checker/_actions";

// Command types for fact checker WebSocket messages
interface FactCheckCommand {
  runId: string;
  command: "connect" | "start" | "stop";
  params?: {
    articleContent: string;
    title: string;
  };
}

// Event envelope from backend
interface FactCheckerEvent {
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

interface UseFactCheckConnectionOptions {
  runId: string;
  userId: string;
}

interface UseFactCheckConnectionReturn {
  startRun: (articleContent: string, title: string) => void;
  cancelRun: () => void;
  isConnected: boolean;
  connectionState: ConnectionState;
}

/**
 * Hook that bridges fact checker WebSocket events to the Zustand store.
 * Handles connection lifecycle, event dispatching, and DB persistence.
 */
export function useFactCheckConnection({
  runId,
  userId,
}: UseFactCheckConnectionOptions): UseFactCheckConnectionReturn {
  const hasConnectedRef = useRef(false);
  const runIdRef = useRef(runId);
  const userIdRef = useRef(userId);

  useEffect(() => {
    runIdRef.current = runId;
    userIdRef.current = userId;
  }, [runId, userId]);

  // Handle incoming WebSocket events
  const handleEvent = useCallback((data: unknown) => {
    const event = data as FactCheckerEvent;
    if (!event || typeof event !== "object" || !("type" in event)) return;

    const store = useFactCheckStore.getState();
    const currentRunId = runIdRef.current;

    switch (event.type) {
      case "heartbeat":
        // Handled by useEdenWebSocket
        return;

      case "status": {
        const { status, message } = event.payload as {
          status: string;
          message: string;
        };
        store.setStatus(status as "extracting" | "verifying", message);
        return;
      }

      case "progress": {
        const { message } = event.payload as { message: string };
        store.setStatus(store.status as "extracting" | "verifying", message);
        return;
      }

      case "extraction": {
        const { totalFacts } = event.payload as { totalFacts: number };
        store.setTotalFacts(totalFacts);
        // Persist extraction progress to DB
        updateFactCheckRunStatus(
          currentRunId,
          userIdRef.current,
          "extracting",
          {
            totalFacts,
          },
        ).catch(console.error);
        return;
      }

      case "verification": {
        const { verification } = event.payload as {
          factIndex: number;
          total: number;
          verification: import("@/components/fact-checker").FactVerification;
        };
        store.addVerification(verification);
        // Persist verification progress to DB
        const newVerifiedCount = store.verifiedFacts + 1;
        updateFactCheckRunStatus(currentRunId, userIdRef.current, "verifying", {
          verifiedFacts: newVerifiedCount,
        }).catch(console.error);
        return;
      }

      case "complete": {
        const { results } = event.payload as {
          results: import("@/db/schema").FactCheckResults;
        };
        store.setResults(results);
        // Persist final results to DB
        updateFactCheckRunResults(
          currentRunId,
          userIdRef.current,
          results,
        ).catch(console.error);
        return;
      }

      case "error": {
        const { message } = event.payload as { message: string };
        store.setError(message);
        // Persist error state to DB
        updateFactCheckRunStatus(currentRunId, userIdRef.current, "error", {
          errorMessage: message,
        }).catch(console.error);
        return;
      }
    }
  }, []);

  // Handle connection state changes
  const handleStateChange = useCallback((_state: ConnectionState) => {
    // No-op for now; connectionState is tracked by useEdenWebSocket
  }, []);

  // Use Eden WebSocket with heartbeat monitoring
  const {
    state: connectionState,
    send,
    connect,
  } = useEdenWebSocket<unknown, FactCheckCommand>({
    subscribe: api["fact-checker"].run.subscribe,
    onEvent: handleEvent,
    onStateChange: handleStateChange,
    autoReconnect: true,
    heartbeat: {
      intervalMs: 30000,
      timeoutMs: 60000,
    },
  });

  // Send connect command when connection is established
  useEffect(() => {
    if (connectionState === "connected" && !hasConnectedRef.current) {
      hasConnectedRef.current = true;
      send({ runId: runIdRef.current, command: "connect" });
    }
    if (connectionState === "closed" || connectionState === "idle") {
      hasConnectedRef.current = false;
    }
  }, [connectionState, send]);

  // Initialize connection on mount
  useEffect(() => {
    connect();
  }, [connect]);

  // Start a fact check run
  const startRun = useCallback(
    (articleContent: string, title: string) => {
      const store = useFactCheckStore.getState();
      store.reset();
      store.setRunId(runIdRef.current);
      store.setArticleContent(articleContent);
      store.setStatus("pending", "Starting fact check...");

      send({
        runId: runIdRef.current,
        command: "start",
        params: { articleContent, title },
      });
    },
    [send],
  );

  // Cancel a running fact check
  const cancelRun = useCallback(() => {
    send({ runId: runIdRef.current, command: "stop" });
  }, [send]);

  return {
    startRun,
    cancelRun,
    isConnected: connectionState === "connected",
    connectionState,
  };
}
