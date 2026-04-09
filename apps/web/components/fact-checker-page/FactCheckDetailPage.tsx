"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Download,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { FactVerification } from "@/components/fact-checker";
import { SplitViewLayout } from "@/components/fact-checker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth/hooks";
import { markdownToHtml } from "@/lib/rich-text";
import { useFactCheckStore } from "@/stores/fact-check-store";

import { getFactCheckRun } from "../../app/(main)/fact-checker/_actions";
import { useFactCheckConnection } from "./useFactCheckConnection";

interface FactCheckDetailPageProps {
  runId: string;
}

export function FactCheckDetailPage({ runId }: FactCheckDetailPageProps) {
  const { user } = useAuth();
  const store = useFactCheckStore();
  const hasAutoStartedRef = useRef(false);

  const { startRun, cancelRun, isConnected } = useFactCheckConnection({
    runId,
    userId: user?.id ?? "",
  });

  // Fetch run data from DB
  const {
    data: run,
    isLoading: isRunLoading,
    isError: isRunError,
  } = useQuery({
    queryKey: ["fact-check-run", runId, user?.id],
    queryFn: () => getFactCheckRun(runId, user?.id ?? ""),
    enabled: !!user?.id,
  });

  // Reset store on unmount
  useEffect(() => {
    return () => {
      useFactCheckStore.getState().reset();
    };
  }, []);

  // Hydrate store from saved results or set up for active run
  useEffect(() => {
    if (!run) return;

    if (run.status === "complete" && run.results && run.articleContent) {
      // Saved completed run -- hydrate from DB
      store.hydrateFromSaved(run.results, run.articleContent);
    } else if (run.status === "extracting" || run.status === "verifying") {
      // In-progress run -- store will be updated via WS events
      store.setRunId(runId);
      store.setArticleContent(run.articleContent);
      store.setStatus(run.status, "Reconnecting to active run...");
      if (run.totalFacts) store.setTotalFacts(run.totalFacts);
    } else if (run.status === "pending") {
      // Not yet started -- prepare for auto-start
      store.setRunId(runId);
      store.setArticleContent(run.articleContent);
      store.setStatus("pending");
    } else if (run.status === "error") {
      store.setRunId(runId);
      store.setArticleContent(run.articleContent);
      store.setError(run.errorMessage ?? "An unknown error occurred");
    }
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-start pending runs when WS connects
  useEffect(() => {
    if (
      run &&
      run.status === "pending" &&
      isConnected &&
      !hasAutoStartedRef.current &&
      store.status !== "complete"
    ) {
      hasAutoStartedRef.current = true;
      startRun(run.articleContent, run.title);
    }
  }, [run, isConnected, startRun, store.status]);

  // Build a markdown report from results
  const buildReport = useCallback(() => {
    if (!store.results) return "";
    const { results } = store;
    const article = store.articleContent ?? run?.articleContent ?? "";
    const runTitle = run?.title ?? "Fact Check Report";
    const accuracy = Math.round(results.summary.overallAccuracyScore);

    const lines: string[] = [
      `# ${runTitle}`,
      "",
      `**Accuracy:** ${accuracy}% | **Facts checked:** ${results.summary.totalFacts}`,
      "",
      "---",
      "",
      "## Article",
      "",
      article,
      "",
      "---",
      "",
      "## Fact Check Results",
      "",
    ];

    for (const [i, v] of (results.facts as FactVerification[]).entries()) {
      lines.push(`### ${i + 1}. [${v.status}] ${v.fact.statement}`);
      lines.push("");
      lines.push(`**Confidence:** ${Math.round(v.confidence * 100)}%`);
      lines.push("");
      lines.push(v.reasoning);
      if (v.recommendations?.length) {
        lines.push("");
        lines.push("**Suggested replacements:**");
        for (const rec of v.recommendations) {
          lines.push(`- ${rec.replacement}`);
        }
      }
      if (v.sources?.length) {
        lines.push("");
        lines.push("**Sources:**");
        for (const src of v.sources) {
          lines.push(`- [${src.title}](${src.url})`);
        }
      }
      lines.push("");
    }

    return lines.join("\n");
  }, [store.results, store.articleContent, run]);

  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const report = buildReport();
    if (!report) return;
    try {
      const html = markdownToHtml(report);
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([report], { type: "text/plain" }),
        }),
      ]);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  }, [buildReport]);

  const handleDownload = useCallback(() => {
    const report = buildReport();
    if (!report) return;
    const runTitle = run?.title ?? "fact-check-report";
    const slug = runTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const blob = new Blob([report], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded report");
  }, [buildReport, run?.title]);

  // Loading state
  if (isRunLoading || !user) {
    return (
      <PageShell>
        <Card className="p-8">
          <div className="flex items-center justify-center">
            <Spinner className="w-8 h-8" />
            <span className="ml-2 text-muted-foreground">
              Loading fact check...
            </span>
          </div>
        </Card>
      </PageShell>
    );
  }

  // Not found / error fetching
  if (isRunError || !run) {
    return (
      <PageShell>
        <Card className="p-8">
          <div className="flex flex-col items-center justify-center gap-4">
            <TriangleAlert className="h-10 w-10 text-muted-foreground" />
            <p className="text-muted-foreground">Fact check not found.</p>
            <Link href="/fact-checker">
              <Button variant="outline">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to list
              </Button>
            </Link>
          </div>
        </Card>
      </PageShell>
    );
  }

  // Error state
  if (store.status === "error") {
    return (
      <PageShell>
        <BackLink />
        <Card className="p-8">
          <div className="flex flex-col items-center justify-center gap-4">
            <TriangleAlert className="h-10 w-10 text-destructive" />
            <p className="font-medium">Fact check failed</p>
            <p className="text-sm text-muted-foreground text-center max-w-md">
              {store.error}
            </p>
            <Link href="/fact-checker">
              <Button variant="outline">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to list
              </Button>
            </Link>
          </div>
        </Card>
      </PageShell>
    );
  }

  // Results view
  if (store.status === "complete" && store.results) {
    const { results } = store;
    const accuracy = Math.round(results.summary.overallAccuracyScore);
    const completedAgo = results.generatedAt
      ? formatTimeAgo(results.generatedAt)
      : null;

    return (
      <PageShell>
        <div className="flex flex-col gap-4">
          {/* Header bar */}
          <div className="flex items-center justify-between">
            <BackLink />
            <div className="flex items-center gap-3">
              <Badge variant="outline">
                {results.summary.totalFacts} facts checked
              </Badge>
              <Badge variant="outline">{accuracy}% accuracy</Badge>
              {completedAgo && (
                <span className="text-xs text-muted-foreground">
                  {completedAgo}
                </span>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={handleCopy}
                title="Copy report to clipboard"
              >
                {copied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleDownload}
                title="Download report as Markdown"
              >
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-xl font-semibold">{run.title}</h1>

          {/* Results */}
          <SplitViewLayout
            articleContent={store.articleContent ?? run.articleContent}
            verifications={results.facts as FactVerification[]}
            summary={results.summary}
          />
        </div>
      </PageShell>
    );
  }

  // Progress view (extracting or verifying)
  const progressPercent =
    store.totalFacts > 0
      ? Math.round((store.verifiedFacts / store.totalFacts) * 100)
      : 0;

  return (
    <PageShell>
      <div className="flex flex-col gap-4">
        <BackLink />

        <h1 className="text-xl font-semibold">{run.title}</h1>

        {/* Progress card */}
        <Card className="p-6">
          <div className="flex flex-col gap-4">
            {/* biome-ignore lint/a11y/useSemanticElements: live progress region */}
            <div
              className="flex items-center gap-3"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <div className="flex-1">
                <p className="font-medium">
                  {store.status === "extracting"
                    ? "Extracting factual claims..."
                    : store.status === "verifying"
                      ? `Verifying ${store.verifiedFacts}/${store.totalFacts} facts`
                      : "Starting fact check..."}
                </p>
                {store.message && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {store.message}
                  </p>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={cancelRun}>
                <Ban className="mr-1.5 h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>

            {store.status === "verifying" && store.totalFacts > 0 && (
              <Progress value={progressPercent} />
            )}
          </div>
        </Card>

        {/* Incremental verifications preview */}
        {store.verifications.length > 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Verified so far ({store.verifications.length})
            </p>
            <div className="grid gap-2">
              {store.verifications.map((v, idx) => (
                <VerificationPreviewCard
                  key={v.fact.id}
                  verification={v}
                  index={idx + 1}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}

// -- Helper components --

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <div className="max-w-desktop mx-auto py-6 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/fact-checker"
      className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
    >
      <ArrowLeft className="mr-1 h-4 w-4" />
      Back to list
    </Link>
  );
}

const statusColorMap: Record<string, string> = {
  True: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  "Mostly True":
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  Misleading:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  False: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  Unverifiable:
    "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400",
};

function VerificationPreviewCard({
  verification,
  index,
}: {
  verification: FactVerification;
  index: number;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <span className="text-xs font-mono text-muted-foreground mt-0.5">
        #{index}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm line-clamp-1">{verification.fact.statement}</p>
      </div>
      <Badge className={statusColorMap[verification.status] ?? "bg-gray-100"}>
        {verification.status}
      </Badge>
    </div>
  );
}

function formatTimeAgo(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}
