"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { FactVerification } from "./VerdictCard";
import { statusColors, statusIcons } from "./VerdictFilter";

/**
 * Border colors for the preview card based on verdict status.
 */
const borderColors = {
  True: "border-green-500",
  "Mostly True": "border-blue-500",
  Misleading: "border-yellow-500",
  False: "border-red-500",
  Unverifiable: "border-gray-500",
};

interface HighlightPreviewCardProps {
  verification: FactVerification;
}

/**
 * Mini verdict card shown on hover preview.
 * Displays condensed version with status, confidence, and truncated reasoning.
 */
export function HighlightPreviewCard({
  verification,
}: HighlightPreviewCardProps) {
  const { status, reasoning, confidence } = verification;

  return (
    <div
      className={cn(
        "max-w-xs p-2 rounded-lg shadow-lg bg-card border",
        borderColors[status],
      )}
    >
      <div className="flex items-center gap-2 mb-1">
        <Badge className={cn("text-xs", statusColors[status])}>
          {statusIcons[status]} {status}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {(confidence * 100).toFixed(0)}%
        </span>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2">{reasoning}</p>
    </div>
  );
}
