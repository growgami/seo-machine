import type { LintIssue, LintRule, LintRuleContext } from "../types";

export const noDoubleSpacesRule: LintRule = {
  id: "no-double-spaces",
  name: "No Double Spaces",
  description:
    "Flags consecutive spaces in text (including non-breaking spaces)",
  severity: "error",
  defaultEnabled: true,
  canFormat: true,
  check: (text: string, context: LintRuleContext): LintIssue[] => {
    const issues: LintIssue[] = [];
    // Match 2+ consecutive space characters (regular or non-breaking \u00A0)
    const regex = /[ \u00A0]{2,}/g;
    let match: RegExpExecArray | null;

    // biome-ignore lint/suspicious/noAssignInExpressions: editor requirements
    while ((match = regex.exec(text)) !== null) {
      issues.push({
        ruleId: "no-double-spaces",
        ruleName: "No Double Spaces",
        message: `Found ${match[0].length} consecutive spaces`,
        severity: "error",
        startOffset: match.index,
        endOffset: match.index + match[0].length,
        nodeKey: context.node.getKey(),
        paragraphIndex: context.paragraphIndex,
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
