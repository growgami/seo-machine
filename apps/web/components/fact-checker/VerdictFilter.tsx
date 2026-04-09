"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type FactStatus =
  | "True"
  | "Mostly True"
  | "Misleading"
  | "False"
  | "Unverifiable";

const ALL_STATUSES: FactStatus[] = [
  "True",
  "Mostly True",
  "Misleading",
  "False",
  "Unverifiable",
];

const statusColors: Record<FactStatus, string> = {
  True: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  "Mostly True":
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  Misleading:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  False: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  Unverifiable:
    "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
};

const statusIcons: Record<FactStatus, string> = {
  True: "✓",
  "Mostly True": "✓",
  Misleading: "⚠",
  False: "✗",
  Unverifiable: "?",
};

interface VerdictFilterProps {
  selectedStatuses: Set<FactStatus>;
  onToggle: (status: FactStatus) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  className?: string;
}

export function VerdictFilter({
  selectedStatuses,
  onToggle,
  onSelectAll,
  onClearAll,
  className,
}: VerdictFilterProps) {
  const allSelected = selectedStatuses.size === ALL_STATUSES.length;
  const noneSelected = selectedStatuses.size === 0;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <span className="text-sm font-medium text-muted-foreground">Filter:</span>
      {ALL_STATUSES.map((status) => (
        <Button
          key={status}
          variant={selectedStatuses.has(status) ? "default" : "outline"}
          size="sm"
          onClick={() => onToggle(status)}
          className={cn(
            "transition-all",
            selectedStatuses.has(status) && statusColors[status],
          )}
        >
          {statusIcons[status]} {status}
        </Button>
      ))}
      <div className="flex gap-1 ml-auto">
        <Button
          variant="ghost"
          size="sm"
          onClick={onSelectAll}
          disabled={allSelected}
          className="text-xs"
        >
          All
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClearAll}
          disabled={noneSelected}
          className="text-xs"
        >
          None
        </Button>
      </div>
    </div>
  );
}

export { ALL_STATUSES, statusColors, statusIcons };
