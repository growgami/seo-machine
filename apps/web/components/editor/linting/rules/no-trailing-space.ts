import type { LintIssue, LintRule, LintRuleContext } from "../types";

export const noTrailingSpacesRule: LintRule = {
  id: "no-trailing-spaces",
  name: "No Trailing Spaces",
  description: "Flags trailing whitespace at the end of lines",
  severity: "error",
  defaultEnabled: true,
  canFormat: true,
  check: (text: string, context: LintRuleContext): LintIssue[] => {
    const issues: LintIssue[] = [];
    // Include non-breaking space (\u00A0) which is common in copied text
    const regex = /[ \t\u00A0]+$/gm;
    let match: RegExpExecArray | null;

    // biome-ignore lint/suspicious/noAssignInExpressions: editor requirements
    while ((match = regex.exec(text)) !== null) {
      issues.push({
        ruleId: "no-trailing-spaces",
        ruleName: "No Trailing Spaces",
        message: "Trailing whitespace detected",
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
    // Remove trailing whitespace
    const before = text.slice(0, issue.startOffset);
    const after = text.slice(issue.endOffset);
    return before + after;
  },
};
