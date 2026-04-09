import type { KeywordTarget } from "../../types";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KeywordCluster {
  name: string;
  primaryKeyword: string;
  keywords: string[];
  avgDifficulty: "easy" | "medium" | "hard";
  opportunity: number;
}

interface ContentGap {
  topic: string;
  reason: string;
  existingCoverage: "none" | "partial" | "outdated";
  opportunity: "high" | "medium" | "low";
}

interface KeywordResearchResult {
  topic: string;
  clusters: KeywordCluster[];
  targets: KeywordTarget[];
  contentGaps: ContentGap[];
}

interface KeywordResearchTabResultsProps {
  data?: KeywordResearchResult;
  selectedKeyword?: string;
  isApproving?: boolean;
  onApprove?: (target: KeywordTarget) => void;
}

const difficultyColors = {
  easy: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  medium: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  hard: "bg-red-500/15 text-red-600 dark:text-red-400",
};

export function KeywordResearchTabResults({
  data,
  selectedKeyword,
  isApproving = false,
  onApprove,
}: KeywordResearchTabResultsProps) {
  const [localSelection, setLocalSelection] = useState(selectedKeyword);

  const selectedTarget = useMemo(
    () => data?.targets.find((target) => target.keyword === localSelection),
    [data?.targets, localSelection],
  );

  if (!data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Keyword Research</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Start the workflow to run keyword research for your topic.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Keyword Targets for “{data.topic}”</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.targets.map((target) => {
            const isSelected = target.keyword === localSelection;
            return (
              <button
                key={target.slug}
                type="button"
                onClick={() => setLocalSelection(target.keyword)}
                className={cn(
                  "w-full rounded-lg border p-4 text-left transition-colors",
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/40",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <p className="font-medium text-foreground">{target.keyword}</p>
                    <p className="text-sm text-muted-foreground">
                      {target.suggestedTitle}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{target.intent}</Badge>
                      <Badge variant="secondary">{target.searchVolume} volume</Badge>
                      <Badge
                        variant="secondary"
                        className={difficultyColors[target.difficulty]}
                      >
                        {target.difficulty}
                      </Badge>
                      <Badge variant="outline">{target.cluster}</Badge>
                    </div>
                  </div>
                  {isSelected && <Badge>Selected</Badge>}
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>

      {selectedTarget && (
        <Card>
          <CardHeader>
            <CardTitle>Approval Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium">Proposed title</p>
              <p className="text-sm text-muted-foreground">
                {selectedTarget.suggestedTitle}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium">Related keywords</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedTarget.relatedKeywords.map((keyword) => (
                  <Badge key={keyword} variant="outline">
                    {keyword}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium">Content gaps to address</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {selectedTarget.contentGaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </div>
            {onApprove && (
              <Button
                onClick={() => onApprove(selectedTarget)}
                disabled={isApproving}
              >
                {isApproving ? "Approving…" : "Approve Target and Continue"}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Cluster Opportunities</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {data.clusters.map((cluster) => (
            <div key={cluster.name} className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{cluster.name}</p>
                <Badge variant="secondary">{cluster.opportunity}/100</Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Primary keyword: {cluster.primaryKeyword}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {cluster.keywords.join(", ")}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
