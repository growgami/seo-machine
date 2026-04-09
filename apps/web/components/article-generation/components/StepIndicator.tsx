import type { StepStatus } from "../types";

import { Spinner } from "@/components/ui/spinner";

interface StepIndicatorProps {
  status: StepStatus;
  step: number;
}

export function StepIndicator({ status, step }: StepIndicatorProps) {
  if (status === "running") {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5">
        <Spinner className="w-4 h-4 text-blue-500" />
      </span>
    );
  }

  if (status === "complete") {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded bg-green-500/20 text-green-600 dark:text-green-400">
        ✓
      </span>
    );
  }

  if (status === "error") {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded bg-red-500/20 text-red-600 dark:text-red-400">
        !
      </span>
    );
  }

  if (status === "locked") {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded bg-muted/50 text-muted-foreground/50">
        {step}
      </span>
    );
  }

  // pending
  return (
    <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded bg-muted text-muted-foreground">
      {step}
    </span>
  );
}
