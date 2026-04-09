/**
 * LLM-optimized output formatter for lint results.
 * Transforms raw lint issues into structured output optimized for LLM consumption.
 */

import type { LintIssue, LintSeverity } from "./types";

import { extractContext, type TextContext } from "../utils/context-extractor";
import {
  createPositionConverter,
  type Position,
} from "../utils/position-converter";

/**
 * A formatted issue with position and context for LLM consumption.
 */
export interface FormattedIssue {
  /** Rule identifier (kebab-case) */
  ruleId: string;
  /** Human-readable rule name */
  ruleName: string;
  /** Descriptive message about the issue */
  message: string;
  /** Severity level */
  severity: LintSeverity;
  /** Position in document with offset, line, and column */
  position: {
    start: Position;
    end: Position;
  };
  /** Surrounding text context */
  context: TextContext;
}

/**
 * LLM-optimized lint result with grouped issues and summary statistics.
 */
export interface FormattedLintResult {
  /** True if no issues were found */
  isClean: boolean;
  /** Fixable issues, sorted by position (top to bottom) */
  fixable: FormattedIssue[];
  /** Unfixable issues, sorted by position (top to bottom) */
  unfixable: FormattedIssue[];
  /** Summary statistics */
  summary: {
    /** Total number of issues */
    total: number;
    /** Number of fixable issues */
    fixableCount: number;
    /** Number of unfixable issues */
    unfixableCount: number;
    /** Counts by rule ID */
    byRule: Record<string, { count: number; fixable: boolean }>;
    /** Counts by severity level */
    bySeverity: Record<LintSeverity, number>;
  };
}

/**
 * Options for formatting lint results.
 */
export interface FormatLintResultOptions {
  /** Number of context characters before/after issue (default: 30) */
  contextChars?: number;
}

/**
 * Transform raw lint issues into LLM-optimized structured output.
 *
 * The output groups issues by fixability and sorts them by position for
 * efficient LLM processing. Each issue includes position (offset + line/column)
 * and context (before/matched/after) for precise location.
 *
 * @param issues - Raw lint issues to format
 * @param text - Full document text (for position and context extraction)
 * @param options - Formatting options
 * @returns Formatted result with grouped issues and summary
 */
export function formatLintResult(
  issues: LintIssue[],
  text: string,
  options: FormatLintResultOptions = {},
): FormattedLintResult {
  const { contextChars = 30 } = options;

  // Create position converter (caches line mapping for efficiency)
  const toPosition = createPositionConverter(text);

  // Helper to format a single issue
  const formatIssue = (issue: LintIssue): FormattedIssue => ({
    ruleId: issue.ruleId,
    ruleName: issue.ruleName,
    message: issue.message,
    severity: issue.severity,
    position: {
      start: toPosition(issue.startOffset),
      end: toPosition(issue.endOffset),
    },
    context: extractContext(
      text,
      issue.startOffset,
      issue.endOffset,
      contextChars,
    ),
  });

  // Partition issues by fixability (canFormat === true vs anything else)
  const fixableIssues = issues.filter((i) => i.canFormat === true);
  const unfixableIssues = issues.filter((i) => i.canFormat !== true);

  // Sort each partition by startOffset (top to bottom in document)
  fixableIssues.sort((a, b) => a.startOffset - b.startOffset);
  unfixableIssues.sort((a, b) => a.startOffset - b.startOffset);

  // Format each issue
  const fixable = fixableIssues.map(formatIssue);
  const unfixable = unfixableIssues.map(formatIssue);

  // Build by-rule summary
  const byRule: Record<string, { count: number; fixable: boolean }> = {};
  for (const issue of issues) {
    if (!byRule[issue.ruleId]) {
      byRule[issue.ruleId] = { count: 0, fixable: issue.canFormat === true };
    }
    byRule[issue.ruleId].count++;
  }

  // Build by-severity summary (initialize all to 0)
  const bySeverity: Record<LintSeverity, number> = {
    error: 0,
    warning: 0,
    info: 0,
  };
  for (const issue of issues) {
    bySeverity[issue.severity]++;
  }

  return {
    isClean: issues.length === 0,
    fixable,
    unfixable,
    summary: {
      total: issues.length,
      fixableCount: fixable.length,
      unfixableCount: unfixable.length,
      byRule,
      bySeverity,
    },
  };
}
