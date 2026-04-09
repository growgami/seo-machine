import type { StepStatus } from "../../types";
import { Download04Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Markdown } from "@/components/ui/markdown";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { useModels } from "../../hooks/useModels";

interface ArticleWriterData {
  data: {
    article: string;
    audit?: {
      initialSnapshot: { text: string; wordCount: number; timestamp: number };
      events: Array<{
        type: "lint-fix" | "compression" | "flow" | "bold";
        iteration: number;
        target: { ruleId?: string; section?: string; paragraphIndex?: number };
        outcome: "applied" | "skipped" | "rolled_back";
        reasoning: string;
        issueDelta?: number;
        wordsRemoved?: number;
      }>;
      unresolvedIssues: Array<{
        ruleId: string;
        message: string;
        position: { line: number; column: number };
        reason: string;
      }>;
      summary: {
        editsApplied: number;
        editsSkipped: number;
        editsRolledBack: number;
        hitLimit: boolean;
        initialWordCount: number;
        finalWordCount: number;
      };
    };
  };
  reasoning?: Array<{
    type: string;
    text: string;
  }>;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    durationMs: number;
  };
}

interface ArticleWriterResultsProps {
  modelStatuses: Record<string, StepStatus>;
  modelData: Record<string, ArticleWriterData | null>;
  articleTitle?: string;
  /** Optional: Only show tabs for these model keys (user's selected models) */
  selectedModelKeys?: string[];
}

function ModelStatusIcon({ status }: { status: StepStatus }) {
  switch (status) {
    case "running":
      return <Spinner className="size-3.5" />;
    case "complete":
      return (
        <span className="size-3.5 rounded-full bg-green-500/20 text-green-600 dark:text-green-400 flex items-center justify-center text-[10px] font-bold">
          ✓
        </span>
      );
    case "error":
      return (
        <span className="size-3.5 rounded-full bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center text-[10px] font-bold">
          !
        </span>
      );
    // case "pending":
    default:
      return <span className="size-3.5 rounded-full bg-muted" />;
  }
}

export function ArticleWriterTabResults({
  modelStatuses,
  modelData,
  articleTitle,
  selectedModelKeys,
}: ArticleWriterResultsProps) {
  const { modelKeys: allModelKeys, modelDisplayNames } = useModels();

  // Use selected models if provided, otherwise fall back to all models
  const modelKeys = selectedModelKeys ?? allModelKeys;

  const sanitizeFilename = (name: string) =>
    name
      .replace(/[^a-zA-Z0-9-_ ]/g, "")
      .trim()
      .replace(/\s+/g, "-");

  const handleExportMarkdown = (article: string, modelKey: string) => {
    const modelSuffix = modelKey.toLowerCase();
    const filename = articleTitle
      ? `${sanitizeFilename(articleTitle)}-${modelSuffix}.md`
      : `article-${modelSuffix}.md`;
    const blob = new Blob([article], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Find first completed model to set as default tab
  const defaultModel =
    modelKeys.find((key) => modelStatuses[key] === "complete") || modelKeys[0];

  return (
    <Tabs
      defaultValue={defaultModel}
      orientation="horizontal"
      className="w-full"
    >
      <TabsList className="inline-flex flex-row! gap-1" variant="default">
        {modelKeys.map((modelKey) => (
          <TabsTrigger
            key={modelKey}
            value={modelKey}
            className="gap-2 px-4 py-2"
            disabled={modelStatuses[modelKey] === "pending"}
          >
            <ModelStatusIcon status={modelStatuses[modelKey]} />
            <span className="hidden sm:inline">
              {modelDisplayNames[modelKey]}
            </span>
            <span className="sm:hidden">{modelKey}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      {modelKeys.map((modelKey) => {
        const data = modelData[modelKey];
        const status = modelStatuses[modelKey];

        return (
          <TabsContent key={modelKey} value={modelKey}>
            {status === "running" && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Spinner className="size-8 mb-4" />
                <p className="text-lg font-medium text-foreground">
                  Generating with {modelDisplayNames[modelKey]}...
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  This may take a few minutes.
                </p>
              </div>
            )}

            {status === "pending" && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="size-12 rounded-full bg-muted flex items-center justify-center mb-4">
                  <span className="text-2xl text-muted-foreground">⏳</span>
                </div>
                <p className="text-lg font-medium text-foreground">
                  Waiting to start...
                </p>
              </div>
            )}

            {status === "error" && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="size-12 rounded-full bg-red-500/20 flex items-center justify-center mb-4">
                  <span className="text-2xl text-red-500">⚠️</span>
                </div>
                <p className="text-lg font-medium text-foreground">
                  Generation failed for {modelDisplayNames[modelKey]}
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  Please try re-running this step.
                </p>
              </div>
            )}

            {status === "complete" && data && (
              <ModelArticleContent
                data={data}
                modelKey={modelKey}
                onExport={() =>
                  handleExportMarkdown(data.data.article, modelKey)
                }
              />
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

interface ModelArticleContentProps {
  data: ArticleWriterData;
  modelKey: string;
  onExport: () => void;
}

function ModelArticleContent({
  data,
  modelKey,
  onExport,
}: ModelArticleContentProps) {
  const { modelDisplayNames } = useModels();
  const { article, audit } = data.data;
  const { usage } = data;

  // Toggle state for showing original vs edited article
  const [showOriginal, setShowOriginal] = useState(false);

  // Get original text from audit trail (if available)
  const originalText = audit?.initialSnapshot?.text;
  const hasOriginal = !!originalText;
  const displayArticle = showOriginal && hasOriginal ? originalText : article;

  // Word count reflects the currently displayed content
  const wordCount = displayArticle.split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Article Content */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <span
                className={cn(
                  "px-2 py-0.5 text-xs font-medium rounded-full",
                  "bg-primary/10 text-primary",
                )}
              >
                {modelDisplayNames[modelKey]}
              </span>
              Generated Article
            </CardTitle>
            <div className="flex items-center gap-3">
              {/* Original/Edited Toggle - only show if audit data exists */}
              {hasOriginal && (
                <div className="flex items-center gap-1 border border-border rounded-lg p-1">
                  <Button
                    variant={showOriginal ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setShowOriginal(true)}
                    className="h-7 px-3 text-xs"
                  >
                    Original
                  </Button>
                  <Button
                    variant={!showOriginal ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setShowOriginal(false)}
                    className="h-7 px-3 text-xs"
                  >
                    Edited
                  </Button>
                </div>
              )}
              <span className="text-sm text-muted-foreground">
                {wordCount.toLocaleString()} words
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={onExport}
                className="gap-1.5"
              >
                <HugeiconsIcon icon={Download04Icon} className="size-4" />
                Export
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-background rounded-lg p-6 border border-border">
            <article>
              <Markdown variant="article">{displayArticle}</Markdown>
            </article>
          </div>
        </CardContent>
      </Card>

      {/* Usage Statistics */}
      {usage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Generation Statistics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">
                  Input Tokens
                </p>
                <p className="text-lg font-semibold">
                  {usage.inputTokens?.toLocaleString() ?? "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">
                  Output Tokens
                </p>
                <p className="text-lg font-semibold">
                  {usage.outputTokens?.toLocaleString() ?? "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">
                  Total Tokens
                </p>
                <p className="text-lg font-semibold">
                  {usage.totalTokens?.toLocaleString() ?? "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">Duration</p>
                <p className="text-lg font-semibold">
                  {(usage.durationMs / 1000).toFixed(2)}s
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
