"use client";

import { Markdown } from "@/components/ui/markdown";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

import type { FactVerification } from "./VerdictCard";
import { HighlightedMarkdown } from "./HighlightedMarkdown";

interface ArticlePaneProps {
  articleContent: string;
  verifications?: FactVerification[]; // Optional verifications for highlighting
  className?: string;
}

export function ArticlePane({
  articleContent,
  verifications,
  className,
}: ArticlePaneProps) {
  if (!articleContent) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-full text-muted-foreground",
          className,
        )}
      >
        No article content available.
      </div>
    );
  }

  // Check if we have verifications with sourceSpan for highlighting
  const hasHighlights = verifications?.some((v) => v.fact.sourceSpan);

  return (
    <ScrollArea className={cn("h-full", className)}>
      <div className="p-4">
        {hasHighlights && verifications ? (
          <HighlightedMarkdown
            content={articleContent}
            verifications={verifications}
          />
        ) : (
          <Markdown variant="article">{articleContent}</Markdown>
        )}
      </div>
    </ScrollArea>
  );
}
