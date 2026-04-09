import type { LintIssue, LintRule, LintRuleContext } from "../types";

/**
 * Em dash character (—) U+2014
 */
const EM_DASH = "—";

export const noEmDashRule: LintRule = {
  id: "no-em-dash",
  name: "No Em Dashes",
  description: "Flags usage of em dashes (—)",
  severity: "warning",
  defaultEnabled: true,
  canFormat: true,
  options: {},
  check: (text: string, context: LintRuleContext): LintIssue[] => {
    const issues: LintIssue[] = [];

    let index = text.indexOf(EM_DASH);
    while (index !== -1) {
      issues.push({
        ruleId: "no-em-dash",
        ruleName: "No Em Dashes",
        message: "Avoid using em dashes (—) - use hyphens or en dashes instead",
        severity: "warning",
        startOffset: index,
        endOffset: index + 1,
        nodeKey: context.node.getKey(),
        paragraphIndex: context.paragraphIndex,
        canFormat: true,
      });
      index = text.indexOf(EM_DASH, index + 1);
    }

    return issues;
  },
  format: (text: string): string => {
    // Replace em dashes with a spaced en dash (common alternative)
    return text.replace(/—/g, " - ");
  },
};
