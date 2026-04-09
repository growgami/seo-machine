"use client";

import type { FactVerification } from "./VerdictCard";
import { useEffect, useMemo, useState } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

import { useHighlightRefs, useHighlightStore } from "./useHighlightNavigation";
import { VerdictCard } from "./VerdictCard";
import { ALL_STATUSES, type FactStatus, VerdictFilter } from "./VerdictFilter";

export interface FactCheckerSummary {
  totalFacts: number;
  trueCount: number;
  mostlyTrueCount: number;
  misleadingCount: number;
  falseCount: number;
  unverifiableCount: number;
  overallAccuracyScore: number;
}

interface IssuesPanelProps {
  verifications: FactVerification[];
  summary: FactCheckerSummary;
  className?: string;
  onNavigateToHighlight?: (factId: string) => void;
}

export function IssuesPanel({
  verifications,
  summary: _summary,
  className,
  onNavigateToHighlight,
}: IssuesPanelProps) {
  const [selectedStatuses, setSelectedStatuses] = useState<Set<FactStatus>>(
    new Set(),
  );

  // Refs for scroll targeting to cards
  const cardRefs = useHighlightRefs();

  // Subscribe to activeFactId for auto-scroll when highlight is clicked
  const activeFactId = useHighlightStore((state) => state.activeFactId);

  // Auto-scroll to card when a highlight is clicked
  useEffect(() => {
    if (activeFactId) {
      cardRefs.scrollTo(activeFactId);
    }
  }, [activeFactId, cardRefs]);

  const toggleStatus = (status: FactStatus) => {
    setSelectedStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
  };

  const selectAll = () => setSelectedStatuses(new Set(ALL_STATUSES));
  const clearAll = () => setSelectedStatuses(new Set());

  const filteredVerifications = useMemo(
    () =>
      selectedStatuses.size === 0
        ? verifications
        : verifications.filter((v) => selectedStatuses.has(v.status)),
    [verifications, selectedStatuses],
  );

  const showingFiltered =
    selectedStatuses.size > 0 && selectedStatuses.size < ALL_STATUSES.length;

  return (
    <div className={cn("flex h-full flex-col", className)}>
      {/* Header */}
      <div className="shrink-0 pb-2">
        <div className="flex items-center justify-between">
          {showingFiltered && (
            <span className="text-sm text-muted-foreground">
              Showing {filteredVerifications.length} of {verifications.length}
            </span>
          )}
        </div>

        {/* Filter controls */}
        <VerdictFilter
          selectedStatuses={selectedStatuses}
          onToggle={toggleStatus}
          onSelectAll={selectAll}
          onClearAll={clearAll}
        />
      </div>

      {/* Scrollable list of verdict cards */}
      <div className="flex-1 min-h-0 overflow-hidden -mx-1">
        <ScrollArea className="h-full px-1">
          {filteredVerifications.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              No verifications match the selected filters.
            </div>
          ) : (
            <div className="space-y-3 pb-4">
              {filteredVerifications.map((verification, idx) => (
                <VerdictCard
                  key={verification.fact.id}
                  ref={cardRefs.setRef(verification.fact.id)}
                  verification={verification}
                  index={idx + 1}
                  onNavigateToHighlight={onNavigateToHighlight}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
