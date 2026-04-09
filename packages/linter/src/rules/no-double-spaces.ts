import type { LintContext, LintIssue, LintRule } from "../core/types";

import { findSkipRegions, isInSkipRegion } from "../utils/skip-regions";

/**
 * Rule to detect consecutive spaces in text (including non-breaking spaces).
 *
 * Fixable: Replaces multiple spaces with a single space.
 * Skips: Fenced code blocks, inline code.
 */
export const noDoubleSpacesRule: LintRule = {
  id: "no-double-spaces",
  name: "No Double Spaces",
  description:
    "Flags consecutive spaces in text (including non-breaking spaces)",
  severity: "error",
  defaultEnabled: true,
  canFormat: true,
  check: (text: string, _context: LintContext): LintIssue[] => {
    const issues: LintIssue[] = [];
    const skipRegions = findSkipRegions(text);

    // Match 2+ consecutive space characters (regular or non-breaking \u00A0)
    const regex = /[ \u00A0]{2,}/g;
    let match: RegExpExecArray | null;

    // biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
    while ((match = regex.exec(text)) !== null) {
      // Skip if inside a code block or inline code
      if (isInSkipRegion(match.index, skipRegions)) {
        continue;
      }

      issues.push({
        ruleId: "no-double-spaces",
        ruleName: "No Double Spaces",
        message: `Found ${match[0].length} consecutive spaces`,
        severity: "error",
        startOffset: match.index,
        endOffset: match.index + match[0].length,
        canFormat: true,
      });
    }

    return issues;
  },
  format: (text: string, issue: LintIssue): string => {
    // Replace multiple spaces with a single space
    const before = text.slice(0, issue.startOffset);
    const after = text.slice(issue.endOffset);
    return `${before} ${after}`;
  },
};
