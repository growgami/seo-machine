"use client";

import { useWorkflowStore } from "@/stores/workflow-store";
import { useStudioStore } from "@/stores/studio-store";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Markdown } from "@/components/ui/markdown";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  MODEL_DISPLAY_NAMES,
  type ModelKey,
} from "@/components/article-generation/types";

interface ComparisonSectionProps {
  workflowId: string;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function ComparisonSection({
  workflowId: _workflowId,
}: ComparisonSectionProps) {
  const { modelData, modelStatuses, selectedModelKeys } = useWorkflowStore();
  const { originalContent, setOriginalContent, unlockSection } =
    useStudioStore();

  const availableModels = selectedModelKeys.filter(
    (key) => modelData[key] != null,
  );

  const isLoading =
    availableModels.length === 0 &&
    selectedModelKeys.some(
      (k) => modelStatuses[k] === "running" || modelStatuses[k] === "pending",
    );

  const extractContent = (raw: unknown): string => {
    if (typeof raw === "string") return raw;
    if (raw && typeof raw === "object") {
      const obj = raw as Record<string, unknown>;
      if (typeof obj.data === "object" && obj.data) {
        const data = obj.data as Record<string, unknown>;
        if (typeof data.articleContent === "string") return data.articleContent;
        if (typeof data.article === "string") return data.article;
      }
    }
    return "";
  };

  const handleSelectWinner = (modelKey: string) => {
    const text = extractContent(modelData[modelKey]);
    if (text) {
      setOriginalContent(text);
      unlockSection("editor");
      unlockSection("images");
    }
  };

  if (isLoading) {
    return (
      <Card className="flex flex-col items-center justify-center gap-6 py-24 rounded-xl">
        <CardContent className="flex flex-col gap-3 w-52">
          <Skeleton className="h-2 rounded-full" />
          <Skeleton className="h-2 rounded-full w-3/4" />
          <Skeleton className="h-2 rounded-full w-1/2" />
          <Skeleton className="h-2 rounded-full w-2/3" />
        </CardContent>
        <p className="text-caption">Models are writing the article…</p>
      </Card>
    );
  }

  if (availableModels.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center py-24 rounded-xl">
        <CardContent>
          <p className="text-caption">No article drafts available yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-heading">Select the Best Draft</h2>
        <p className="text-caption mt-1">
          {originalContent
            ? "Winner selected. You can change it by selecting another."
            : "Pick the draft you want to edit and publish."}
        </p>
      </div>

      <Tabs defaultValue={availableModels[0]}>
        <TabsList className="w-full justify-start">
          {availableModels.map((key) => {
            const status = modelStatuses[key];
            return (
              <TabsTrigger key={key} value={key} className="gap-2 text-[13px]">
                {MODEL_DISPLAY_NAMES[key as ModelKey] ?? key}
                {status === "running" && (
                  <span className="size-1.5 rounded-full bg-foreground inline-block animate-pulse" />
                )}
                {status === "complete" && (
                  <span className="size-1.5 rounded-full bg-emerald-600 inline-block" />
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {availableModels.map((key) => {
          const text = extractContent(modelData[key]);
          const wordCount = countWords(text);
          const isWinner = originalContent === text && text.length > 0;

          return (
            <TabsContent key={key} value={key} className="mt-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-[13px] font-medium text-foreground">
                    {MODEL_DISPLAY_NAMES[key as ModelKey] ?? key}
                  </span>
                  <span
                    className="studio-mono text-[12px] tabular-nums"
                    style={{ color: "var(--studio-text-3)" }}
                  >
                    {wordCount.toLocaleString()} words
                  </span>
                  {isWinner && (
                    <span
                      className="text-[11px] font-medium rounded px-1.5 py-0.5"
                      style={{
                        color: "var(--studio-success)",
                        background: "var(--studio-success-bg)",
                      }}
                    >
                      Winner
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectWinner(key)}
                  className="rounded-lg text-[13px] transition-colors duration-150"
                  style={
                    isWinner
                      ? {
                          color: "var(--studio-success)",
                          borderColor: "var(--studio-success)",
                          background: "var(--studio-success-bg)",
                        }
                      : {
                          borderColor: "var(--studio-border)",
                          color: "var(--studio-text-2)",
                        }
                  }
                >
                  {isWinner ? "Selected" : "Select as Winner"}
                </Button>
              </div>

              <Card className="max-h-[600px] overflow-y-auto [scrollbar-width:thin] rounded-xl">
                <CardContent className="p-5">
                  {text ? (
                    <Markdown variant="article">{text}</Markdown>
                  ) : (
                    <div className="flex flex-col gap-3 py-8 px-2">
                      <Skeleton className="h-2 rounded-full" />
                      <Skeleton className="h-2 rounded-full w-5/6" />
                      <Skeleton className="h-2 rounded-full w-4/6" />
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
