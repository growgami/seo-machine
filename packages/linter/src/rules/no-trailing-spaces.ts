import type { LintContext, LintIssue, LintRule } from "../core/types";

import { findSkipRegions, isInSkipRegion } from "../utils/skip-regions";

/**
 * Rule to detect trailing whitespace at the end of lines.
 *
 * Fixable: Removes trailing whitespace.
 * Skips: Fenced code blocks.
 */
export const noTrailingSpacesRule: LintRule = {
  id: "no-trailing-spaces",
  name: "No Trailing Spaces",
  description: "Flags trailing whitespace at the end of lines",
  severity: "error",
  defaultEnabled: true,
  canFormat: true,
  check: (text: string, _context: LintContext): LintIssue[] => {
    const issues: LintIssue[] = [];
    const skipRegions = findSkipRegions(text);

    // Include non-breaking space (\u00A0) which is common in copied text
    // Match trailing whitespace before newline or at end of string
    const regex = /[ \t\u00A0]+$/gm;
    let match: RegExpExecArray | null;

    // biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
    while ((match = regex.exec(text)) !== null) {
      // Skip if inside a fenced code block
      if (isInSkipRegion(match.index, skipRegions)) {
        continue;
      }

      issues.push({
        ruleId: "no-trailing-spaces",
        ruleName: "No Trailing Spaces",
        message: "Trailing whitespace detected",
        severity: "error",
        startOffset: match.index,
        endOffset: match.index + match[0].length,
        canFormat: true,
      });
    }

    return issues;
  },
  format: (text: string, issue: LintIssue): string => {
    // Remove trailing whitespace
    const before = text.slice(0, issue.startOffset);
    const after = text.slice(issue.endOffset);
    return before + after;
  },
};
