"use client";

import { ExternalLink } from "lucide-react";

import { useWorkflowStore } from "@/stores/workflow-store";

/**
 * Displays real-time research progress during Step 2.
 * Matches Parallel AI dashboard design: progress bar, stats, recent URLs.
 */
export function ResearchProgress() {
  const researchProgress = useWorkflowStore((s) => s.researchProgress);
  const stepStatus = useWorkflowStore((s) => s.stepStatuses.researcher);

  // Only show during active research
  if (!researchProgress || stepStatus !== "running") {
    return null;
  }

  const {
    pagesRead,
    pagesConsidered,
    currentActivity,
    progressMeter,
    recentUrls,
  } = researchProgress;

  // Extract domain from URL for display
  const getDomain = (url: string) => {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  };

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-border/50 bg-muted/30 p-3">
      {/* Progress bar */}
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
        {Array.from({ length: 50 }).map((_, i) => (
          <div
            key={i}
            className={`h-full flex-1 ${
              i < Math.floor(progressMeter / 2)
                ? "bg-orange-500"
                : "bg-transparent"
            } ${i > 0 ? "ml-px" : ""}`}
          />
        ))}
      </div>

      {/* Stats and URLs row */}
      <div className="flex gap-6">
        {/* Left: Stats */}
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          {pagesRead !== null && (
            <span className="font-medium text-foreground">
              {pagesRead}{" "}
              <span className="font-normal text-muted-foreground">
                pages read
              </span>
            </span>
          )}
          {pagesConsidered !== null && (
            <span className="font-medium text-foreground">
              {pagesConsidered}{" "}
              <span className="font-normal text-muted-foreground">
                pages considered
              </span>
            </span>
          )}
        </div>

        {/* Right: Recent URLs */}
        {recentUrls && recentUrls.length > 0 && (
          <div className="flex flex-1 flex-col gap-1 overflow-hidden text-xs">
            {recentUrls.map((url, i) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="text-muted-foreground/50">[{i + 1}]</span>
                <span className="truncate">{getDomain(url)}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Current activity message (if not a URL) */}
      {currentActivity && !currentActivity.startsWith("http") && (
        <div className="border-t border-border/50 pt-2 text-xs text-muted-foreground">
          {currentActivity}
        </div>
      )}
    </div>
  );
}
