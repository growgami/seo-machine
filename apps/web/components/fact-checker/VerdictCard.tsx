"use client";

import { MapPin } from "lucide-react";
import { forwardRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useHighlightStore } from "./useHighlightNavigation";
import { VerdictDetailDialog } from "./VerdictDetailDialog";
import { type FactStatus, statusColors, statusIcons } from "./VerdictFilter";

const statusBorderColors: Record<FactStatus, string> = {
  True: "border-l-green-500",
  "Mostly True": "border-l-blue-500",
  Misleading: "border-l-yellow-500",
  False: "border-l-red-500",
  Unverifiable: "border-l-gray-500",
};

interface ExtractedFact {
  id: string;
  statement: string;
  sourceSpan?: string;
  searchQuery: string;
  context: string;
  location: string;
}

interface SearchSource {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
  quotes?: string[];
}

export interface ReplacementSuggestion {
  replacement: string;
  sourceIndices: number[]; // 1-based indices into the sources array
  confidence: number; // 0-1 scale
  approach: "correct" | "qualify" | "soften";
}

export interface FactVerification {
  fact: ExtractedFact;
  status: FactStatus;
  reasoning: string;
  sources: SearchSource[];
  confidence: number;
  verifiedAt: number;
  recommendations?: ReplacementSuggestion[];
}

interface VerdictCardProps {
  verification: FactVerification;
  index: number;
  className?: string;
  onNavigateToHighlight?: (factId: string) => void;
}

export const VerdictCard = forwardRef<HTMLDivElement, VerdictCardProps>(
  function VerdictCard(
    { verification, index, className, onNavigateToHighlight },
    ref,
  ) {
    const { fact, status } = verification;
    const activeFactId = useHighlightStore((state) => state.activeFactId);
    const [dialogOpen, setDialogOpen] = useState(false);

    const isActive = activeFactId === fact.id;
    const hasSourceSpan = Boolean(fact.sourceSpan);

    const handleNavigateClick = (e: React.MouseEvent) => {
      e.stopPropagation(); // Don't trigger dialog open
      if (onNavigateToHighlight) {
        onNavigateToHighlight(fact.id);
      }
    };

    const handleCardClick = () => {
      setDialogOpen(true);
    };

    return (
      <div ref={ref}>
        <button
          type="button"
          tabIndex={0}
          onClick={handleCardClick}
          className={cn(
            "rounded-lg border bg-card",
            "border-l-4",
            statusBorderColors[status],
            "flex w-full flex-col gap-1.5 p-4",
            "hover:bg-muted/50 transition-colors cursor-pointer",
            isActive && "ring-2 ring-primary/50",
            className,
          )}
        >
          {/* Row 1: Index, Badge, MapPin button */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-muted-foreground shrink-0">
              #{index}
            </span>
            <Badge className={cn("shrink-0", statusColors[status])}>
              {statusIcons[status]} {status}
            </Badge>
            {hasSourceSpan && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={handleNavigateClick}
                title="Scroll to highlight in article"
              >
                <MapPin className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
          {/* Row 2: Statement (truncated) */}
          <p className="text-sm text-left line-clamp-2">{fact.statement}</p>
        </button>

        <VerdictDetailDialog
          verification={verification}
          index={index}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
      </div>
    );
  },
);
