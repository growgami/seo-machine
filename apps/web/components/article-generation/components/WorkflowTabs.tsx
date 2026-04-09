import type { StepStatus } from "../types";

import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { workflowSteps } from "../types";
import { StepIndicator } from "./StepIndicator";

interface WorkflowTabsProps {
  stepStatuses: Record<string, StepStatus>;
  isStepAccessible: (stepId: string) => boolean;
}

export function WorkflowTabs({
  stepStatuses,
  isStepAccessible,
}: WorkflowTabsProps) {
  return (
    <TabsList
      variant="line"
      className={cn(
        "shrink-0",
        // Mobile: horizontal scrollable
        "flex-row overflow-x-auto lg:overflow-x-visible",
        // Desktop: vertical sidebar
        "lg:flex-col lg:w-48 lg:h-auto lg:items-stretch",
        // Consistent spacing
        "gap-1 p-1",
      )}
    >
      <TabsTrigger
        value="metadata"
        className={cn(
          "justify-start gap-2 px-3 py-2",
          "whitespace-nowrap text-sm font-medium",
          "lg:w-full",
        )}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded bg-muted">
          ⚙
        </span>
        Metadata
      </TabsTrigger>
      {workflowSteps.map((step) => {
        const status = stepStatuses[step.id];
        const isAccessible = isStepAccessible(step.id);

        return (
          <TabsTrigger
            key={step.id}
            value={step.id}
            disabled={!isAccessible}
            className={cn(
              "justify-start gap-2 px-3 py-2",
              "whitespace-nowrap text-sm font-medium",
              "lg:w-full",
              !isAccessible && "opacity-50 cursor-not-allowed",
            )}
          >
            <StepIndicator status={status} step={step.step} />
            <span className={cn(!isAccessible && "text-muted-foreground/50")}>
              {step.name}
            </span>
          </TabsTrigger>
        );
      })}
    </TabsList>
  );
}
