"use client";

import type { ConnectionState } from "@seo-machine/ws/core";
import { RefreshCw, WifiOff } from "lucide-react";

interface ConnectionStatusProps {
  state: ConnectionState;
  onRetry?: () => void;
}

interface ConnectionDotProps {
  state: ConnectionState;
}

/**
 * Minimal dot indicator for connection status.
 * Green = connected, Amber = connecting/reconnecting, Red = disconnected.
 */
export function ConnectionDot({ state }: ConnectionDotProps) {
  const dotClasses = "h-2 w-2 rounded-full";
  const label =
    state === "connected"
      ? "Connected"
      : state === "connecting" || state === "reconnecting"
        ? "Connecting"
        : state === "closed"
          ? "Disconnected"
          : "Idle";
  const colorClass =
    state === "connected"
      ? "bg-green-500"
      : state === "connecting" || state === "reconnecting"
        ? "bg-amber-500 animate-pulse"
        : state === "closed"
          ? "bg-red-500"
          : "bg-gray-400";

  return (
    // biome-ignore lint/a11y/useSemanticElements: inline status indicator, output element would break layout
    <span className="inline-flex items-center" role="status" aria-live="polite">
      <span className={`${dotClasses} ${colorClass}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * Inline connection status indicator.
 * Shows reconnecting state and provides manual retry when exhausted.
 */
export function ConnectionStatus({ state, onRetry }: ConnectionStatusProps) {
  // Don't show anything when connected
  if (state === "connected" || state === "idle") {
    return null;
  }

  if (state === "reconnecting" || state === "connecting") {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-full border border-amber-500/20">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        <span>Reconnecting...</span>
      </div>
    );
  }

  if (state === "closed") {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-red-500/10 text-red-600 dark:text-red-400 rounded-full border border-red-500/20">
        <WifiOff className="h-3.5 w-3.5" />
        <span>Connection lost</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="ml-1 px-2 py-0.5 text-xs font-medium bg-red-500/20 hover:bg-red-500/30 rounded transition-colors"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return null;
}
