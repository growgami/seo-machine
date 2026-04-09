"use client";

import { useEffect, useRef } from "react";
import { useWorkflowStore } from "@/stores/workflow-store";
import { cn } from "@/lib/utils";

export function ActivityFeed() {
  const { activityLog, stepStatuses } = useWorkflowStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (isNearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activityLog.length]);

  const STEP_ESTIMATES: Record<string, string> = {
    "keyword-research": "~30s",
    planner: "~20s",
    researcher: "~2m",
    "writing-planner": "~30s",
    "article-writer": "~3m",
    "article-assessment": "~1m",
    "fact-checker": "~2m",
    publisher: "~1m",
  };

  const hasRunningStep = Object.values(stepStatuses).some(
    (s) => s === "running",
  );
  const runningStep = Object.entries(stepStatuses).find(
    ([, s]) => s === "running",
  );
  const estimate = runningStep ? STEP_ESTIMATES[runningStep[0]] : null;

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const statusText = hasRunningStep
    ? estimate
      ? `running · est. ${estimate}`
      : "running"
    : activityLog.length > 0
      ? "complete"
      : "idle";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Header */}
      <div className="activity-rail-header">
        <span className="activity-rail-title">Activity</span>
        <span
          className="activity-rail-status"
          style={hasRunningStep ? { color: "var(--studio-accent)" } : undefined}
        >
          {statusText}
        </span>
      </div>

      {/* Log */}
      <div
        ref={scrollRef}
        style={{ flex: 1, overflowY: "auto" }}
        role="log"
        aria-live="polite"
        aria-label="Pipeline activity log"
      >
        {activityLog.length === 0 ? (
          <div
            style={{
              padding: "24px 12px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            {hasRunningStep && (
              <span
                style={{
                  display: "inline-block",
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  background: "var(--studio-accent)",
                  margin: "0 auto 4px",
                  animation: "studio-pulse 1.5s ease-in-out infinite",
                }}
              />
            )}
            <p
              style={{
                fontSize: "12px",
                color: "var(--studio-text-3)",
              }}
            >
              {hasRunningStep ? "Pipeline running..." : "Waiting for pipeline"}
            </p>
          </div>
        ) : (
          <div>
            {activityLog.map((entry) => (
              <div
                key={entry.id}
                style={{
                  padding: "8px 12px",
                  borderBottom: "1px solid var(--studio-border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    className={cn(
                      "pipeline-step-indicator",
                      entry.status === "complete" && "ind-complete",
                      entry.status === "running" && "ind-running",
                      entry.status === "error" && "ind-error",
                    )}
                    style={{ flexShrink: 0, marginTop: "1px" }}
                    aria-hidden="true"
                  />
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 500,
                      color: "var(--studio-text-2)",
                      flex: 1,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {entry.stepName}
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      color: "var(--studio-text-3)",
                      fontFamily: "var(--font-mono), monospace",
                      flexShrink: 0,
                    }}
                  >
                    {formatTime(entry.timestamp)}
                  </span>
                </div>
                {entry.message && (
                  <p
                    style={{
                      fontSize: "11px",
                      color: "var(--studio-text-3)",
                      paddingLeft: "14px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {entry.message}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
