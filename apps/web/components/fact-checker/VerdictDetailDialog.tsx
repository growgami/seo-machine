"use client";

import type { FactVerification, ReplacementSuggestion } from "./VerdictCard";
import {
  Calendar,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Quote,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Markdown } from "@/components/ui/markdown";
import { cn } from "@/lib/utils";

import { statusColors, statusIcons } from "./VerdictFilter";

interface VerdictDetailDialogProps {
  verification: FactVerification;
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const approachColors: Record<ReplacementSuggestion["approach"], string> = {
  correct: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  qualify:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  soften:
    "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
};

const approachLabels: Record<ReplacementSuggestion["approach"], string> = {
  correct: "Correction",
  qualify: "Qualification",
  soften: "Softened",
};

export function VerdictDetailDialog({
  verification,
  index,
  open,
  onOpenChange,
}: VerdictDetailDialogProps) {
  const { fact, status, reasoning, sources, confidence } = verification;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="font-mono text-muted-foreground">#{index}</span>
            <Badge className={cn(statusColors[status])}>
              {statusIcons[status]} {status}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 space-y-4 pr-2">
          {/* Claim Section */}
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Claim
            </h4>
            <p className="text-sm leading-relaxed">{fact.statement}</p>
          </div>

          {/* Search Query Section */}
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Search Query
            </h4>
            <div className="p-3 rounded-lg bg-muted/30 border border-muted font-mono text-sm">
              {fact.searchQuery}
            </div>
          </div>

          {/* Confidence Bar */}
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Confidence
            </h4>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${confidence * 100}%` }}
                />
              </div>
              <span className="text-sm font-medium tabular-nums">
                {(confidence * 100).toFixed(0)}%
              </span>
            </div>
          </div>

          {/* Reasoning Section */}
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Why this verdict
            </h4>
            <div className="p-3 rounded-lg bg-muted/50 border border-muted">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {reasoning}
              </p>
            </div>
          </div>

          {/* Suggested Replacements */}
          {verification.status !== "True" &&
            verification.recommendations &&
            verification.recommendations.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                  Suggested Replacements ({verification.recommendations.length})
                </h4>
                <div className="space-y-2">
                  {verification.recommendations.map((rec, i) => (
                    <RecommendationCard
                      key={i}
                      recommendation={rec}
                      sources={sources}
                      index={i + 1}
                    />
                  ))}
                </div>
              </div>
            )}

          {/* Sources Section */}
          {sources.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Sources ({sources.length})
              </h4>
              <div className="space-y-2">
                {sources.map((source, i) => (
                  <SourceCard key={i} source={source} index={i + 1} />
                ))}
              </div>
            </div>
          )}

          {/* Location */}
          <div className="text-xs text-muted-foreground pt-2 border-t">
            <span className="font-medium">Location:</span> {fact.location}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface SourceCardProps {
  source: {
    title: string;
    url: string;
    snippet: string;
    publishedDate?: string | Date;
    quotes?: string[];
  };
  index: number;
}

function SourceCard({ source, index }: SourceCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const formatDate = (date: string | Date) => {
    if (date instanceof Date) {
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
    return date;
  };

  return (
    <Collapsible
      open={isExpanded}
      onOpenChange={setIsExpanded}
      className="rounded-xl border bg-card shadow-sm"
    >
      {/* Header - Always visible */}
      <CollapsibleTrigger className="flex w-full items-start gap-3 p-2 hover:bg-muted/30 transition-colors cursor-pointer text-left">
        <span className="text-sm font-bold text-primary shrink-0 mt-0.5">
          {index}.
        </span>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start gap-2">
            <h4 className="text-base font-semibold text-foreground leading-tight">
              {source.title}
            </h4>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
              title="Open source"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          {source.publishedDate && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              <span>{formatDate(source.publishedDate)}</span>
            </div>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-5 w-5 text-muted-foreground shrink-0 transition-transform duration-200",
            isExpanded && "rotate-180",
          )}
        />
      </CollapsibleTrigger>

      {/* Expanded Content */}
      <CollapsibleContent>
        <div className="px-4 pb-4 pt-0 space-y-4">
          {/* Source Text */}
          <div className="pl-6">
            <h5 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Source Text
            </h5>
            <div className="rounded-lg bg-muted/40 p-4">
              <Markdown className="text-sm leading-relaxed">
                {source.snippet}
              </Markdown>
            </div>
          </div>

          {/* Supporting Quotes */}
          {source.quotes && source.quotes.length > 0 && (
            <div className="pl-6">
              <h5 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <Quote className="h-3.5 w-3.5" />
                Key Quotes ({source.quotes.length})
              </h5>
              <div className="space-y-3">
                {source.quotes.map((quote, qi) => (
                  <blockquote
                    key={qi}
                    className="border-l-3 border-primary/50 pl-4 py-2 bg-primary/5 rounded-r-lg"
                  >
                    <p className="text-sm leading-relaxed text-foreground italic">
                      &ldquo;{quote}&rdquo;
                    </p>
                  </blockquote>
                ))}
              </div>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

interface RecommendationCardProps {
  recommendation: ReplacementSuggestion;
  sources: { title: string; url: string; snippet: string }[];
  index: number;
}

function RecommendationCard({
  recommendation,
  sources,
  index,
}: RecommendationCardProps) {
  const [copied, setCopied] = useState(false);
  const { replacement, sourceIndices, confidence, approach } = recommendation;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(replacement);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  // Resolve source titles for citation display (1-based to 0-based)
  const citedSources = sourceIndices
    .map((idx) => ({ index: idx, source: sources[idx - 1] }))
    .filter((s) => s.source);

  return (
    <div className="rounded-lg border bg-card p-3 space-y-2">
      {/* Header: index, approach badge, confidence, copy button */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-muted-foreground">
          #{index}
        </span>
        <Badge className={cn("text-xs", approachColors[approach])}>
          {approachLabels[approach]}
        </Badge>
        <span className="text-xs text-muted-foreground ml-auto">
          {(confidence * 100).toFixed(0)}%
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={handleCopy}
          title="Copy replacement text"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>

      {/* Replacement text */}
      <p className="text-sm leading-relaxed">{replacement}</p>

      {/* Source citations */}
      {citedSources.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {citedSources.map(({ index: srcIdx, source }) => (
            <a
              key={srcIdx}
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:text-primary transition-colors"
              title={source.title}
            >
              [{srcIdx}]
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
