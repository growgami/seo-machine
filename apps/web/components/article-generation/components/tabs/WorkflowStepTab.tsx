/** biome-ignore-all lint/suspicious/noExplicitAny: biome-ignore */
import type { KeywordTarget, ModelKey, StepStatus } from "../../types";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { workflowSteps } from "../../types";
import { ResearchProgress } from "../ResearchProgress";
import { ArticleAssessmentTabResults } from "./ArticleAssessmentTabResults";
import { ArticleWriterTabResults } from "./ArticleWriterTabResults";
import { FactCheckerTabResults } from "./FactCheckerTabResults";
import { KeywordResearchTabResults } from "./KeywordResearchTabResults";
import { PublisherTabResults } from "./PublisherTabResults";
import { PlannerTabResults } from "./PlannerTabResults";
import { ResearcherTabResults } from "./ResearcherTabResults";
import { WritingPlanTabResults } from "./WritingPlanTabResults";

interface WorkflowStepTabProps {
  stepId: string;
  stepName: string;
  stepNumber: number;
  status: StepStatus;
  message?: string;
  isWorkflowRunning: boolean;
  onRerun: (stepNumber: number, cascade?: boolean) => void;
  onRerunModel?: (stepNumber: number, modelKey: string) => void;
  stepData?: unknown;
  articleTitle?: string;
  hasArticleStructure?: boolean;
  onApproveKeywordTarget?: (target: KeywordTarget) => void;
  onApproveFinalReview?: () => void;
  // Per-model props for step 4
  modelStatuses?: Record<ModelKey, StepStatus>;
  modelData?: Record<ModelKey, unknown | null>;
  /** User's selected model keys for filtering step 4 tabs */
  selectedModelKeys?: string[];
}

const stepEmojis: Record<number, string> = {
  0: "🎯",
  1: "🔍",
  2: "📚",
  3: "📋",
  4: "📝",
  5: "🏆",
  6: "✓",
  7: "🚀",
};

const statusColors: Record<string, string> = {
  True: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  "Mostly True":
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  Misleading:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  False: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  Unverifiable:
    "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
};

export function WorkflowStepTab({
  stepId,
  stepName,
  stepNumber,
  status,
  message,
  isWorkflowRunning,
  onRerun,
  onRerunModel,
  stepData,
  articleTitle,
  hasArticleStructure,
  onApproveKeywordTarget,
  onApproveFinalReview,
  modelStatuses,
  modelData,
  selectedModelKeys,
}: WorkflowStepTabProps) {
  // State for popover + cascade checkbox
  const [rerunPopoverOpen, setRerunPopoverOpen] = useState(false);
  const [cascadeDownstream, setCascadeDownstream] = useState(false);

  // Disable rerun for step 3 (Writing Planner) when user has provided an article structure
  const canRerun =
    stepNumber > 0 &&
    (status === "complete" || status === "error") &&
    !isWorkflowRunning &&
    !(stepNumber === 3 && hasArticleStructure);

  // Only show cascade option for steps 1-5 (not the last step)
  const showCascadeOption = stepNumber < workflowSteps.length - 1;

  return (
    <TabsContent value={stepId} className="w-full max-w-6xl overflow-hidden">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "inline-flex items-center justify-center w-8 h-8 text-sm font-bold rounded-lg",
                status === "complete" &&
                  "bg-green-500/20 text-green-600 dark:text-green-400",
                status === "running" &&
                  "bg-blue-500/20 text-blue-600 dark:text-blue-400",
                status === "error" &&
                  "bg-red-500/20 text-red-600 dark:text-red-400",
                status === "pending" &&
                  "bg-yellow-500/20 text-yellow-600 dark:text-yellow-400",
                status === "locked" && "bg-muted text-muted-foreground",
              )}
            >
              {status === "complete" && "✓"}
              {status === "running" && <Spinner className="w-4 h-4" />}
              {status === "error" && "!"}
              {(status === "pending" || status === "locked") && stepNumber}
            </span>
            <div className="shrink-0">
              <CardTitle>{stepName}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Step {stepNumber} of {workflowSteps.length}
              </p>
            </div>
            {/* Fact checker summary - inline for step 6 */}
            {stepNumber === 6 &&
              status === "complete" &&
              stepData &&
              (stepData as any).data?.summary && (
                <div className="hidden md:flex flex-1 items-center gap-2 ml-4">
                  <span className="text-sm font-semibold">
                    {(stepData as any).data.summary.overallAccuracyScore.toFixed(0)}%
                  </span>
                  <Progress
                    value={(stepData as any).data.summary.overallAccuracyScore}
                    className="h-2 w-16"
                  />
                  <div className="flex items-center gap-1.5 ml-2">
                    <Badge className={statusColors.True}>
                      {(stepData as any).data.summary.trueCount} True
                    </Badge>
                    <Badge className={statusColors["Mostly True"]}>
                      {(stepData as any).data.summary.mostlyTrueCount} Mostly True
                    </Badge>
                    <Badge className={statusColors.Misleading}>
                      {(stepData as any).data.summary.misleadingCount} Misleading
                    </Badge>
                    <Badge className={statusColors.False}>
                      {(stepData as any).data.summary.falseCount} False
                    </Badge>
                    <Badge className={statusColors.Unverifiable}>
                      {(stepData as any).data.summary.unverifiableCount} Unverifiable
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground ml-2">
                    {(stepData as any).data.summary.totalFacts} checked
                  </span>
                </div>
              )}
            {/* Spacer for non-step-6 or when summary not shown */}
            {!(stepNumber === 6 && status === "complete" && stepData && (stepData as any).data?.summary) && (
              <div className="flex-1" />
            )}
            {/* Step status badge */}
            <span
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-full",
                status === "complete" &&
                  "bg-green-500/15 text-green-600 dark:text-green-400",
                status === "running" &&
                  "bg-blue-500/15 text-blue-600 dark:text-blue-400",
                status === "error" &&
                  "bg-red-500/15 text-red-600 dark:text-red-400",
                status === "pending" &&
                  "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
                status === "locked" && "bg-muted text-muted-foreground",
              )}
            >
              {status === "running" ? "In Progress" : status}
            </span>
            {canRerun && (
              <Popover
                open={rerunPopoverOpen}
                onOpenChange={setRerunPopoverOpen}
              >
                <PopoverTrigger className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 px-3">
                  ↻ Re-run
                </PopoverTrigger>
                <PopoverContent className="w-64" align="end">
                  <div className="space-y-4">
                    <p className="text-sm font-medium">Re-run Options</p>
                    {showCascadeOption && (
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="cascade"
                          checked={cascadeDownstream}
                          onCheckedChange={(checked) =>
                            setCascadeDownstream(!!checked)
                          }
                        />
                        <label
                          htmlFor="cascade"
                          className="text-sm text-muted-foreground cursor-pointer leading-tight"
                        >
                          Also re-run downstream steps
                        </label>
                      </div>
                    )}
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        onRerun(stepNumber, cascadeDownstream);
                        setRerunPopoverOpen(false);
                        setCascadeDownstream(false); // Reset for next time
                      }}
                    >
                      Confirm Re-run
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {stepNumber === 0 && stepData ? (
            <KeywordResearchTabResults
              data={stepData as Parameters<typeof KeywordResearchTabResults>[0]["data"]}
              selectedKeyword={(stepData as any)?.selectedKeyword}
              onApprove={onApproveKeywordTarget}
            />
          ) : stepNumber === 1 && status === "complete" && stepData ? (
            <PlannerTabResults
              data={stepData as Parameters<typeof PlannerTabResults>[0]["data"]}
            />
          ) : stepNumber === 2 && status === "complete" && stepData ? (
            <ResearcherTabResults
              data={
                stepData as Parameters<typeof ResearcherTabResults>[0]["data"]
              }
            />
          ) : stepNumber === 3 && status === "complete" && stepData ? (
            <WritingPlanTabResults
              data={
                stepData as Parameters<typeof WritingPlanTabResults>[0]["data"]
              }
            />
          ) : stepNumber === 4 &&
            (status === "complete" || status === "running") &&
            modelStatuses &&
            modelData ? (
            <ArticleWriterTabResults
              modelStatuses={modelStatuses}
              modelData={
                modelData as Record<
                  ModelKey,
                  | Parameters<
                      typeof ArticleWriterTabResults
                    >[0]["modelData"][ModelKey]
                  | null
                >
              }
              articleTitle={articleTitle}
              selectedModelKeys={selectedModelKeys}
            />
          ) : stepNumber === 5 && status === "complete" && stepData ? (
            <ArticleAssessmentTabResults
              assessmentData={
                (stepData as any).data as Parameters<
                  typeof ArticleAssessmentTabResults
                >[0]["assessmentData"]
              }
              onRerunModel={(modelKey) => onRerunModel?.(5, modelKey)}
              isWorkflowRunning={isWorkflowRunning}
            />
          ) : stepNumber === 6 && stepData && (status === "complete" || status === "pending") ? (
            <div className="space-y-4">
              <FactCheckerTabResults
                factCheckerData={
                  (stepData as any).data as Parameters<
                    typeof FactCheckerTabResults
                  >[0]["factCheckerData"]
                }
              />
              {status === "pending" && onApproveFinalReview && (
                <Button onClick={onApproveFinalReview}>Approve Final Review and Publish</Button>
              )}
            </div>
          ) : stepNumber === 7 && stepData ? (
            <PublisherTabResults
              data={(stepData as any).data as Parameters<typeof PublisherTabResults>[0]["data"]}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                <span className="text-2xl text-muted-foreground">
                  {stepEmojis[stepNumber]}
                </span>
              </div>
              <p className="text-lg font-medium text-foreground">{stepName}</p>
              <p className="text-sm text-muted-foreground mt-2 max-w-md">
                {message
                  ? message
                  : status === "running"
                    ? "This step is currently in progress..."
                    : status === "complete"
                      ? "This step has been completed successfully."
                      : status === "error"
                        ? "An error occurred during this step."
                        : "Content and controls will appear here when this step is active."}
              </p>
              {/* Research progress for Step 2 (Researcher) */}
              {stepNumber === 2 && status === "running" && <ResearchProgress />}
            </div>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}
