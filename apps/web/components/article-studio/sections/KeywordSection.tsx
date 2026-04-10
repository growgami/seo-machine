"use client";

import { useState } from "react";
import { useWorkflowStore } from "@/stores/workflow-store";
import { useStudioStore } from "@/stores/studio-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Check, AlertTriangle, X } from "lucide-react";
import type { KeywordTarget } from "@/components/article-generation/types";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-fetch";

const DIFFICULTY_TEXT: Record<string, string> = {
  easy: "text-emerald-600 dark:text-emerald-400",
  medium: "text-amber-600 dark:text-amber-400",
  hard: "text-red-600 dark:text-red-400",
};

interface KeywordSectionProps {
  workflowId: string;
}

export function KeywordSection({ workflowId }: KeywordSectionProps) {
  const { stepData, stepStatuses } = useWorkflowStore();
  const { unlockSection, setActiveSection } = useStudioStore();

  const kwStatus = stepStatuses["keyword-research"];
  const rawData = stepData["keyword-research"] as
    | {
        targets?: KeywordTarget[];
        recommended?: string;
        selectedKeyword?: string;
      }
    | null
    | undefined;
  const targets = rawData?.targets ?? [];
  const recommendedKeyword = rawData?.recommended;

  const isLoading = kwStatus === "running";
  const isEmpty = !isLoading && targets.length === 0;

  const [isApproving, setIsApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  const handleSelect = async (target: KeywordTarget) => {
    setIsApproving(true);
    setApproveError(null);
    try {
      const res = await apiFetch(`/article/pipeline/${workflowId}/approve`, {
        method: "POST",
        body: JSON.stringify({ step: 0, target }),
      });
      if (!res.ok) throw new Error(`Approval failed: ${res.status}`);
      unlockSection("comparison");
      setActiveSection("comparison");
    } catch (err) {
      setApproveError(
        err instanceof Error ? err.message : "Failed to approve keyword",
      );
    } finally {
      setIsApproving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-heading">Keyword Opportunities</h2>
          <p className="text-caption mt-1">
            Select the best keyword target to continue.
          </p>
        </div>
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton
              key={i}
              className="rounded-lg h-24"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div
          className="flex items-center justify-center size-12 rounded-full"
          style={{
            background: "var(--surface-2)",
            border: "1px solid var(--studio-border)",
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: "var(--studio-text-3)" }}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
        </div>
        <div className="text-center">
          <p
            className="text-[14px] font-medium"
            style={{ color: "var(--studio-text-1)" }}
          >
            No opportunities found
          </p>
          <p className="text-caption mt-0.5">
            Keyword data unavailable for this topic.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-heading">Keyword Opportunities</h2>
        <p className="text-caption mt-1">
          Select the best keyword target to continue.
        </p>
      </div>

      {approveError && (
        <p className="text-[13px] text-destructive">{approveError}</p>
      )}

      <div className="grid gap-3">
        {targets.map((target) => {
          const isRecommended = target.keyword === recommendedKeyword;
          return (
            <Card
              key={target.keyword}
              className={cn(
                "py-0 rounded-xl transition-colors duration-150",
                isRecommended && "relative overflow-hidden",
              )}
              style={{ borderColor: "var(--studio-border)" }}
            >
              {isRecommended && (
                <div
                  className="absolute left-0 inset-y-0 w-0.5 rounded-l-xl"
                  style={{ background: "var(--studio-accent)" }}
                />
              )}
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[14px] font-medium"
                        style={{ color: "var(--studio-text-1)" }}
                      >
                        {target.keyword}
                      </span>
                      {isRecommended && (
                        <span className="studio-tag studio-tag-active text-[11px] rounded px-1.5 py-0.5">
                          Recommended
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[13px] mt-1 leading-snug"
                      style={{ color: "var(--studio-text-2)" }}
                    >
                      {target.suggestedTitle}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5">
                      <span className="studio-tag text-[12px]">
                        Vol: {target.searchVolume}
                      </span>
                      <span
                        className={cn(
                          "text-[12px] flex items-center gap-0.5",
                          DIFFICULTY_TEXT[target.difficulty] ??
                            "text-muted-foreground",
                        )}
                      >
                        {target.difficulty === "easy" && <Check size={11} />}
                        {target.difficulty === "medium" && (
                          <AlertTriangle size={11} />
                        )}
                        {target.difficulty === "hard" && <X size={11} />}
                        {target.difficulty.charAt(0).toUpperCase() +
                          target.difficulty.slice(1)}
                      </span>
                      <span className="studio-tag text-[12px]">
                        {target.intent}
                      </span>
                      {target.cluster && (
                        <span className="studio-tag text-[12px]">
                          {target.cluster}
                        </span>
                      )}
                    </div>

                    {target.relatedKeywords.length > 0 && (
                      <p
                        className="text-[12px] mt-2"
                        style={{ color: "var(--studio-text-3)" }}
                      >
                        {target.relatedKeywords.join(", ")}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleSelect(target)}
                    disabled={isApproving}
                    className="shrink-0 rounded-lg transition-all duration-150 text-[13px]"
                    style={{
                      borderColor: "var(--studio-border)",
                      color: "var(--studio-text-2)",
                    }}
                  >
                    {isApproving ? "Selecting..." : "Select"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
