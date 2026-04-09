"use client";

import { useWorkflowStore } from "@/stores/workflow-store";
import { useStudioStore } from "@/stores/studio-store";
import type { StudioSection } from "@/types/studio";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    stepId: "keyword-research",
    label: "Keywords",
    section: "keywords" as StudioSection,
    shortLabel: "KW",
  },
  {
    stepId: "planner",
    label: "Plan",
    section: null,
    shortLabel: "PL",
  },
  {
    stepId: "researcher",
    label: "Research",
    section: null,
    shortLabel: "RE",
  },
  {
    stepId: "writing-planner",
    label: "Outline",
    section: null,
    shortLabel: "OL",
  },
  {
    stepId: "article-writer",
    label: "Write",
    section: "comparison" as StudioSection,
    shortLabel: "WR",
  },
  {
    stepId: "article-assessment",
    label: "Assess",
    section: "comparison" as StudioSection,
    shortLabel: "AS",
  },
  {
    stepId: "fact-checker",
    label: "Fact Check",
    section: "factcheck" as StudioSection,
    shortLabel: "FC",
  },
  {
    stepId: "publisher",
    label: "Publish",
    section: "publish" as StudioSection,
    shortLabel: "PB",
  },
] as const;

export function StudioProgressBar() {
  const { stepStatuses } = useWorkflowStore();
  const { activeSection, unlockedSections, setActiveSection } =
    useStudioStore();

  const getStepStatus = (stepId: string): string => {
    return stepStatuses[stepId] ?? "locked";
  };

  return (
    <nav aria-label="Pipeline steps">
      <p className="pipeline-section-label">Pipeline</p>
      {STEPS.map((step) => {
        const status = getStepStatus(step.stepId);
        const isClickable =
          step.section !== null && unlockedSections.has(step.section);
        const isActive =
          step.section !== null && activeSection === step.section;
        const isComplete = status === "complete";
        const isRunning = status === "running";
        const isError = status === "error";
        const isPending = status === "pending";

        const indicatorClass = cn(
          "pipeline-step-indicator",
          isComplete && "ind-complete",
          isRunning && "ind-running",
          isError && "ind-error",
          isPending && "ind-pending",
          isActive && !isComplete && !isRunning && "ind-active",
        );

        const badgeText = isComplete
          ? "done"
          : isRunning
            ? "running"
            : isError
              ? "error"
              : null;

        const badgeClass = cn(
          "pipeline-step-badge",
          isComplete && "badge-complete",
          isRunning && "badge-running",
          isError && "badge-error",
        );

        return (
          <button
            key={step.stepId}
            type="button"
            onClick={() => {
              if (isClickable && step.section) {
                setActiveSection(step.section);
              }
            }}
            disabled={!isClickable}
            title={`${step.label}${isRunning ? " — running" : isComplete ? " — complete" : isError ? " — error" : ""}`}
            className={cn(
              "pipeline-step",
              isClickable && "is-clickable",
              isActive && "is-active",
              isRunning && "is-running",
            )}
          >
            <span className={indicatorClass} aria-hidden="true" />
            <span className="pipeline-step-label">{step.label}</span>
            {badgeText && (
              <span className={badgeClass} aria-hidden="true">
                {badgeText}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
