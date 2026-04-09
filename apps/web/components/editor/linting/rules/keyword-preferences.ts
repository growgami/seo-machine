import type { LintIssue, LintRule, LintRuleContext } from "../types";

/**
 * Keyword preference mappings: incorrect -> preferred
 */
const KEYWORD_PREFERENCES: Record<string, string> = {
  "on-chain": "onchain",
  "off-chain": "offchain",
  USDT: "USD₮",
};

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
