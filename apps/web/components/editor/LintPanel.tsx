"use client";

import type { LintIssue, LintRule, LintSeverity } from "./linting/types";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface LintPanelProps {
  issues: LintIssue[];
  rules: LintRule[];
  enabledRules: Record<string, boolean>;
  onIssueClick?: (issue: LintIssue) => void;
  onFormat?: () => void;
  className?: string;
}

const severityColors: Record<LintSeverity, string> = {
  error: "bg-destructive text-destructive-foreground",
  warning: "bg-amber-500 text-white",
  info: "bg-blue-500 text-white",
};

const severityBorderColors: Record<LintSeverity, string> = {
  error: "border-l-destructive",
  warning: "border-l-amber-500",
  info: "border-l-blue-500",
};

export function LintPanel({
  issues,
  rules,
  enabledRules,
  onIssueClick,
  onFormat,
  className,
}: LintPanelProps) {
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const infoCount = issues.filter((i) => i.severity === "info").length;

  // Group issues by severity
  const groupedIssues = {
    error: issues.filter((i) => i.severity === "error"),
    warning: issues.filter((i) => i.severity === "warning"),
    info: issues.filter((i) => i.severity === "info"),
  };

  // Check if there are any formattable issues
  const formattableIssuesCount = issues.filter((issue) => {
    const rule = rules.find((r) => r.id === issue.ruleId);
    const isEnabled =
      enabledRules[issue.ruleId] ?? rule?.defaultEnabled ?? true;
    // Check issue-level canFormat OR rule-level canFormat with format function
    return (issue.canFormat || (rule?.canFormat && rule?.format)) && isEnabled;
  }).length;

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header with counts */}
      <div className="flex items-center gap-2 p-3 border-b border-border">
        <span className="font-semibold text-sm">Issues</span>
        {formattableIssuesCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={onFormat}
            className="h-6 text-xs px-2"
          >
            Format ({formattableIssuesCount})
          </Button>
        )}
        <div className="flex gap-1 ml-auto">
          {errorCount > 0 && (
            <Badge variant="secondary" className={severityColors.error}>
              {errorCount}
            </Badge>
          )}
          {warningCount > 0 && (
            <Badge variant="secondary" className={severityColors.warning}>
              {warningCount}
            </Badge>
          )}
          {infoCount > 0 && (
            <Badge variant="secondary" className={severityColors.info}>
              {infoCount}
            </Badge>
          )}
          {issues.length === 0 && (
            <span className="text-xs text-muted-foreground">No issues</span>
          )}
        </div>
      </div>

      {/* Issues list */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-2 space-y-1">
          {(["error", "warning", "info"] as const).map((severity) => {
            const severityIssues = groupedIssues[severity];
            if (severityIssues.length === 0) return null;

            return (
              <div key={severity} className="space-y-1">
                {severityIssues.map((issue, index) => (
                  <button
                    key={`${issue.ruleId}-${issue.nodeKey}-${index}`}
                    type="button"
                    onClick={() => onIssueClick?.(issue)}
                    className={cn(
                      "w-full text-left p-2 rounded-md border-l-4 bg-muted/50 hover:bg-muted transition-colors",
                      severityBorderColors[issue.severity],
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">
                            {issue.ruleName}
                          </p>
                          <span className="text-xs text-muted-foreground shrink-0">
                            P{(issue.paragraphIndex ?? 0) + 1}:
                            {issue.startOffset}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {issue.message}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
