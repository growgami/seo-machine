import type { LintContext, LintIssue, LintRule } from "../core/types";

import { findSkipRegions, isInSkipRegion } from "../utils/skip-regions";

/**
 * Em dash character (U+2014)
 */
const EM_DASH = "\u2014";

/**
 * Rule to detect em dashes in text.
 *
 * Fixable: Replaces em dashes with spaced hyphens.
 * Skips: Fenced code blocks, inline code.
 */
export const noEmDashRule: LintRule = {
  id: "no-em-dash",
  name: "No Em Dashes",
  description: "Flags usage of em dashes (\u2014)",
  severity: "warning",
  defaultEnabled: true,
  canFormat: true,
  options: {},
  check: (text: string, _context: LintContext): LintIssue[] => {
    const issues: LintIssue[] = [];
    const skipRegions = findSkipRegions(text);

    let index = text.indexOf(EM_DASH);
    while (index !== -1) {
      // Skip if inside a code block or inline code
      if (!isInSkipRegion(index, skipRegions)) {
        issues.push({
          ruleId: "no-em-dash",
          ruleName: "No Em Dashes",
          message:
            "Avoid using em dashes (\u2014) - use hyphens or en dashes instead",
          severity: "warning",
          startOffset: index,
          endOffset: index + 1,
          canFormat: true,
        });
      }
      index = text.indexOf(EM_DASH, index + 1);
    }

    return issues;
  },
  format: (text: string, issue: LintIssue): string => {
    const before = text.slice(0, issue.startOffset);
    const after = text.slice(issue.endOffset);
    const needLeading =
      before.length === 0 || before[before.length - 1] !== " ";
    const needTrailing = after.length === 0 || after[0] !== " ";
    const replacement = `${needLeading ? " " : ""}-${needTrailing ? " " : ""}`;
    return `${before}${replacement}${after}`;
  },
};
