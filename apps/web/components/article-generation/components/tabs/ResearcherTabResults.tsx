"use client";

import { useState } from "react";

import {
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Minus,
  Plus,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Markdown } from "@/components/ui/markdown";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

// Type definitions
interface FieldBasis {
  field: string;
  citations: Array<{
    url: string;
    title?: string;
    excerpts: string[];
  }>;
  reasoning: string;
  confidence: "high" | "medium" | "low";
}

interface ResearcherData {
  runId?: string;
  researchId?: string; // Legacy
  content?: Record<string, unknown>;
  basis?: FieldBasis[];
  report: string; // Fallback for legacy data
  finalStats?: {
    pagesRead: number;
    pagesConsidered: number;
  };
  timeline?: Array<{
    timestamp: number;
    event: string;
  }>;
  createdAt: number;
  finishedAt: number;
  model: string;
}

interface ResearcherResultsProps {
  data: ResearcherData;
}

// Confidence dot component
function ConfidenceDot({
  confidence,
}: {
  confidence: "high" | "medium" | "low";
}) {
  const colors = {
    high: "bg-green-500",
    medium: "bg-yellow-500",
    low: "bg-red-500",
  };

  const labels = {
    high: "High confidence",
    medium: "Medium confidence",
    low: "Low confidence",
  };

  return (
    <Tooltip>
      <TooltipTrigger>
        <span
          className={cn(
            "inline-block w-2 h-2 rounded-full shrink-0",
            colors[confidence],
          )}
        />
      </TooltipTrigger>
      <TooltipContent>{labels[confidence]}</TooltipContent>
    </Tooltip>
  );
}

// Tree node component (recursive)
function TreeNode({
  fieldPath,
  label,
  value,
  depth,
  basis,
  selectedField,
  onSelectField,
}: {
  fieldPath: string;
  label: string;
  value: unknown;
  depth: number;
  basis: FieldBasis[];
  selectedField: string | null;
  onSelectField: (field: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const isObject =
    typeof value === "object" && value !== null && !Array.isArray(value);
  const isArray = Array.isArray(value);
  const isExpandable = isObject || isArray;
  const isLeaf = !isExpandable;

  // For leaf values, check if text is long enough to need expansion
  const stringValue = typeof value === "string" ? value : String(value ?? "");
  const needsExpansion = isLeaf && stringValue.length > 60;

  // Find basis for this field
  const fieldBasis = basis.find((b) => b.field === fieldPath);
  const isSelected = selectedField === fieldPath;

  const handleClick = () => {
    if (fieldBasis) {
      onSelectField(fieldPath);
    }
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  // Truncated value for collapsed state
  const truncatedValue =
    stringValue.length > 60 ? `${stringValue.slice(0, 60)}...` : stringValue;

  return (
    <div style={{ paddingLeft: depth > 0 ? 16 : 0 }} className="py-0.5">
      {/* Header row - always one line */}
      <button
        type="button"
        tabIndex={fieldBasis ? 0 : -1}
        className={cn(
          "flex items-center gap-2 py-1 px-2 rounded cursor-pointer w-full text-left",
          isSelected && "bg-primary/20",
          fieldBasis && !isSelected && "hover:bg-muted/30",
        )}
        onClick={handleClick}
      >
        {/* Index for array items */}
        {label.startsWith("[") && (
          <span className="text-xs text-muted-foreground w-4 shrink-0">
            {label.replace(/[[\]]/g, "")}
          </span>
        )}

        {/* Confidence dot */}
        {fieldBasis && <ConfidenceDot confidence={fieldBasis.confidence} />}

        {/* Field label */}
        {!label.startsWith("[") && (
          <span className="text-sm font-medium text-foreground shrink-0">
            {label}:
          </span>
        )}

        {/* Leaf value - truncated on same line when collapsed */}
        {isLeaf && !isExpanded && (
          <span className="text-sm text-muted-foreground truncate">
            {truncatedValue}
          </span>
        )}

        {/* Array count */}
        {isArray && (
          <span className="text-xs text-muted-foreground">
            [{(value as unknown[]).length}]
          </span>
        )}

        {/* Spacer to push +/- to right */}
        <span className="flex-1" />

        {/* Expand/collapse button on right */}
        {(isExpandable || needsExpansion) && (
          <button
            type="button"
            onClick={handleToggle}
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            {isExpanded ? (
              <Minus className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
          </button>
        )}
      </button>

      {/* Expanded leaf value - shown in highlighted block below */}
      {isLeaf && isExpanded && needsExpansion && (
        <div
          className={cn(
            "ml-6 mt-1 p-3 rounded-md text-sm",
            isSelected
              ? "bg-primary/20 text-foreground"
              : "bg-muted/50 text-muted-foreground",
          )}
        >
          {stringValue}
        </div>
      )}

      {/* Children for objects/arrays */}
      {isExpandable && isExpanded && (
        <div className="border-l border-muted ml-3 mt-1">
          {isObject &&
            Object.entries(value as Record<string, unknown>).map(
              ([key, val]) => (
                <TreeNode
                  key={key}
                  fieldPath={fieldPath ? `${fieldPath}.${key}` : key}
                  label={key}
                  value={val}
                  depth={depth + 1}
                  basis={basis}
                  selectedField={selectedField}
                  onSelectField={onSelectField}
                />
              ),
            )}
          {isArray &&
            (value as unknown[]).map((item, index) => (
              <TreeNode
                key={index}
                fieldPath={`${fieldPath}[${index}]`}
                label={`[${index}]`}
                value={item}
                depth={depth + 1}
                basis={basis}
                selectedField={selectedField}
                onSelectField={onSelectField}
              />
            ))}
        </div>
      )}
    </div>
  );
}

// Tree view container
function ResearchTreeView({
  content,
  basis,
  selectedField,
  onSelectField,
}: {
  content: Record<string, unknown>;
  basis: FieldBasis[];
  selectedField: string | null;
  onSelectField: (field: string) => void;
}) {
  return (
    <div className="bg-muted/50 rounded-lg p-4 border border-border overflow-auto max-h-125">
      {Object.entries(content).map(([key, value]) => (
        <TreeNode
          key={key}
          fieldPath={key}
          label={key}
          value={value}
          depth={0}
          basis={basis}
          selectedField={selectedField}
          onSelectField={onSelectField}
        />
      ))}
    </div>
  );
}

// Basis panel (right side)
function BasisPanel({ basis }: { basis: FieldBasis | null }) {
  if (!basis) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        <p className="text-sm">Select a field to view its basis</p>
      </div>
    );
  }

  const confidenceColors = {
    high: "bg-green-500/10 text-green-700 dark:text-green-400",
    medium: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
    low: "bg-red-500/10 text-red-700 dark:text-red-400",
  };

  return (
    <div className="h-full overflow-auto">
      {/* Header */}
      <div className="sticky top-0 bg-background/95 backdrop-blur pb-3 border-b mb-4">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-lg font-mono">{basis.field}</h3>
          <Badge className={confidenceColors[basis.confidence]}>
            {basis.confidence}
          </Badge>
        </div>
      </div>

      {/* Reasoning */}
      <div className="mb-6">
        <h4 className="text-sm font-medium mb-2 text-muted-foreground">
          Reasoning
        </h4>
        <blockquote className="border-l-2 border-muted-foreground/30 pl-4 italic text-sm">
          {basis.reasoning}
        </blockquote>
      </div>

      {/* Citations */}
      {basis.citations.length > 0 && (
        <div>
          <h4 className="text-sm font-medium mb-2 text-muted-foreground">
            Sources ({basis.citations.length})
          </h4>
          <div className="space-y-3">
            {basis.citations.map((citation, index) => (
              <div
                key={index}
                className="border border-border rounded-lg p-3 bg-muted/30"
              >
                <a
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
                >
                  {citation.title || citation.url}
                  <ExternalLink className="w-3 h-3" />
                </a>
                {citation.excerpts.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {citation.excerpts.map((excerpt, i) => (
                      <p key={i} className="text-xs text-muted-foreground">
                        "{excerpt}"
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Footer with stats and timeline
function ResearchFooter({
  stats,
  timeline,
  createdAt,
}: {
  stats: { pagesRead: number; pagesConsidered: number } | undefined;
  timeline: Array<{ timestamp: number; event: string }> | undefined;
  createdAt: number;
}) {
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);

  const formatRelativeTime = (timestamp: number) => {
    const diff = timestamp - createdAt;
    const seconds = Math.floor(diff / 1000);
    if (seconds < 60) return `+${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `+${minutes}m ${remainingSeconds}s`;
  };

  return (
    <div className="border-t mt-4 pt-4">
      {/* Stats row */}
      {stats && (
        <div className="flex items-center gap-3 mb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-muted-foreground" />
            <Badge variant="secondary">Pages Read: {stats.pagesRead}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              Pages Considered: {stats.pagesConsidered}
            </Badge>
          </div>
        </div>
      )}

      {/* Timeline collapsible */}
      {timeline && timeline.length > 0 && (
        <Collapsible open={isTimelineOpen} onOpenChange={setIsTimelineOpen}>
          <CollapsibleTrigger className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            {isTimelineOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            <Clock className="w-4 h-4" />
            <span>Research Timeline ({timeline.length} events)</span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-3 space-y-2 pl-6 border-l border-muted ml-2">
              {timeline.map((item, index) => (
                <div key={index} className="flex items-start gap-3 text-sm">
                  <span className="text-xs font-mono text-muted-foreground shrink-0 w-16">
                    {formatRelativeTime(item.timestamp)}
                  </span>
                  <span className="text-foreground">{item.event}</span>
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

// Legacy markdown display for backward compatibility
function LegacyDisplay({ data }: { data: ResearcherData }) {
  const { runId, researchId, model, createdAt, finishedAt } = data;
  const displayId = runId || researchId || "N/A";

  const report =
    typeof data.report === "string"
      ? data.report
      : typeof data.report === "object" && data.report !== null
        ? JSON.stringify(data.report, null, 2)
        : String(data.report || "No report available");

  const durationMs = finishedAt - createdAt;
  const durationSeconds = (durationMs / 1000).toFixed(1);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Research Report
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-muted/50 rounded-lg p-4 border border-border">
            <Markdown>{report}</Markdown>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Research Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Research ID</p>
              <p className="text-sm font-mono truncate" title={displayId}>
                {displayId.length > 12
                  ? `${displayId.slice(0, 12)}...`
                  : displayId}
              </p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Model</p>
              <p className="text-sm font-medium">{model}</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Duration</p>
              <p className="text-lg font-semibold">{durationSeconds}s</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Completed</p>
              <p className="text-sm font-medium">
                {new Date(finishedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Main component
export function ResearcherTabResults({ data }: ResearcherResultsProps) {
  const [selectedField, setSelectedField] = useState<string | null>(null);

  // Check if we have new structured content or need to fallback to legacy display
  const hasStructuredContent = data.content && typeof data.content === "object";

  if (!hasStructuredContent) {
    return <LegacyDisplay data={data} />;
  }

  // Find basis for selected field
  const selectedBasis = selectedField
    ? (data.basis?.find((b) => b.field === selectedField) ?? null)
    : null;

  const { runId, researchId, model, createdAt, finishedAt } = data;
  const displayId = runId || researchId || "N/A";
  const durationMs = finishedAt - createdAt;
  const durationSeconds = (durationMs / 1000).toFixed(1);

  return (
    <div className="space-y-4">
      {/* Main split view */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Research Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Tree view */}
            <div>
              <h3 className="text-sm font-medium mb-2 text-muted-foreground">
                Content Structure
              </h3>
              <ResearchTreeView
                content={data.content as Record<string, unknown>}
                basis={data.basis ?? []}
                selectedField={selectedField}
                onSelectField={setSelectedField}
              />
            </div>

            {/* Right: Basis panel */}
            <div className="border-l pl-4 min-h-75">
              <h3 className="text-sm font-medium mb-2 text-muted-foreground">
                Field Basis
              </h3>
              <BasisPanel basis={selectedBasis} />
            </div>
          </div>

          {/* Footer */}
          <ResearchFooter
            stats={data.finalStats}
            timeline={data.timeline}
            createdAt={data.createdAt}
          />
        </CardContent>
      </Card>

      {/* Research Metadata */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Research Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Research ID</p>
              <p className="text-sm font-mono truncate" title={displayId}>
                {displayId.length > 12
                  ? `${displayId.slice(0, 12)}...`
                  : displayId}
              </p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Model</p>
              <p className="text-sm font-medium">{model}</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Duration</p>
              <p className="text-lg font-semibold">{durationSeconds}s</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 border border-border">
              <p className="text-xs text-muted-foreground mb-1">Completed</p>
              <p className="text-sm font-medium">
                {new Date(finishedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
