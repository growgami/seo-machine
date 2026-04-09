import type { LintIssue, LintRule, LintRuleContext } from "../types";

/**
 * Default keyword preferences. Intentionally empty — brand-specific
 * required terminology is configured in /admin/brand and enforced at
 * prompt-render time via the brand config. This rule ships empty so the
 * generic editor doesn't impose a house style on users who haven't opted
 * into one.
 */
const KEYWORD_PREFERENCES: Record<string, string> = {};

export const keywordPreferencesRule: LintRule = {
  id: "keyword-preferences",
  name: "Keyword Preferences",
  description: "Suggests preferred keyword variants",
  severity: "warning",
  defaultEnabled: true,
  canFormat: true,
  options: {},
  check: (text: string, context: LintRuleContext): LintIssue[] => {
    const issues: LintIssue[] = [];

    for (const [incorrect, preferred] of Object.entries(KEYWORD_PREFERENCES)) {
      let index = text.indexOf(incorrect);
      while (index !== -1) {
        issues.push({
          ruleId: "keyword-preferences",
          ruleName: "Keyword Preferences",
          message: `Use "${preferred}" instead of "${incorrect}"`,
          severity: "warning",
          startOffset: index,
          endOffset: index + incorrect.length,
          nodeKey: context.node.getKey(),
          paragraphIndex: context.paragraphIndex,
          canFormat: true,
        });
        index = text.indexOf(incorrect, index + 1);
      }
    }

    return issues;
  },
  format: (text: string): string => {
    let result = text;
    for (const [incorrect, preferred] of Object.entries(KEYWORD_PREFERENCES)) {
      result = result.replaceAll(incorrect, preferred);
    }
    return result;
  },
};
