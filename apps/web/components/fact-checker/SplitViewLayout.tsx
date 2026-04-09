"use client";

import { useCallback } from "react";

import { cn } from "@/lib/utils";

import { ArticlePane } from "./ArticlePane";
import type { FactCheckerSummary } from "./IssuesPanel";
import { IssuesPanel } from "./IssuesPanel";
import {
  HighlightRefsContext,
  useHighlightRefs,
  useHighlightStore,
} from "./useHighlightNavigation";
import type { FactVerification } from "./VerdictCard";

interface SplitViewLayoutProps {
  articleContent: string;
  verifications: FactVerification[];
  summary: FactCheckerSummary;
  className?: string;
}

export function SplitViewLayout({
  articleContent,
  verifications,
  summary,
  className,
}: SplitViewLayoutProps) {
  // Refs for scroll targeting to highlights in article
  const articleRefs = useHighlightRefs();

  // Store action for setting active fact
  const setActiveFactId = useHighlightStore((state) => state.setActiveFactId);

  // Handler for navigating from card to highlight in article
  const handleNavigateToHighlight = useCallback(
    (factId: string) => {
      // Set as active for visual connection
      setActiveFactId(factId);
      // Scroll to highlight in article
      articleRefs.scrollTo(factId);
    },
    [setActiveFactId, articleRefs],
  );

  return (
    <HighlightRefsContext.Provider value={articleRefs.setRef}>
      <div
        className={cn(
          // Mobile: stacked layout
          "flex flex-col gap-4",
          // Desktop: CSS Grid with fixed right column
          "lg:grid lg:grid-cols-[1fr_400px] lg:gap-2",
          // Height management
          "h-[calc(100vh-200px)] min-h-125",
          className,
        )}
      >
        {/* Left/top pane: Article */}
        <div className="flex-1 min-h-0 border rounded-lg overflow-hidden lg:h-full">
          <ArticlePane
            articleContent={articleContent}
            verifications={verifications}
            className="h-full"
          />
        </div>

        {/* Right/bottom pane: Issues */}
        <div className="min-h-80 max-h-[50vh] lg:max-h-full lg:h-full border rounded-lg overflow-hidden p-2">
          <IssuesPanel
            verifications={verifications}
            summary={summary}
            onNavigateToHighlight={handleNavigateToHighlight}
            className="h-full"
          />
        </div>
      </div>
    </HighlightRefsContext.Provider>
  );
}
