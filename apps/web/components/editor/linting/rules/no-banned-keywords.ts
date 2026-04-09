import type { LintIssue, LintRule, LintRuleContext } from "../types";

/**
 * Default list of banned/flagged keywords
 */
export const DEFAULT_BANNED_KEYWORDS = [
  "revolutionary",
  "game-changing",
  "disruptive",
  "web3",
  "apes",
  "bagholders",
  "degens",
  "next-gen",
  "blockchain-powered",
];

export interface NoBannedKeywordsOptions {
  /** Additional keywords to flag (merged with defaults) */
  additionalKeywords?: string[];
  /** Override the default keywords entirely */
  keywords?: string[];
  [key: string]: unknown;
}

export const noBannedKeywordsRule: LintRule = {
  id: "no-banned-keywords",
  name: "No Banned Keywords",
  description: "Flags usage of certain banned or discouraged keywords",
  severity: "warning",
  defaultEnabled: true,
  canFormat: false,
  options: {
    additionalKeywords: [] as string[],
  },
  check: (text: string, context: LintRuleContext): LintIssue[] => {
    const issues: LintIssue[] = [];

    // Get options from context
    const options = context.options as NoBannedKeywordsOptions | undefined;

    // Determine which keywords to use
    let keywords: string[];
    if (options?.keywords) {
      // Full override
      keywords = options.keywords;
    } else {
      // Default + additional
      keywords = [
        ...DEFAULT_BANNED_KEYWORDS,
        ...(options?.additionalKeywords ?? []),
      ];
    }

    // Check for each keyword (case-insensitive)
    for (const keyword of keywords) {
      // Create regex for word boundary matching (case-insensitive)
      const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escapedKeyword}\\b`, "gi");
      let match: RegExpExecArray | null;

      // biome-ignore lint/suspicious/noAssignInExpressions: editor requirements
      while ((match = regex.exec(text)) !== null) {
        issues.push({
          ruleId: "no-banned-keywords",
          ruleName: "No Banned Keywords",
          message: `Avoid using "${match[0]}" - consider alternative phrasing`,
          severity: "warning",
          startOffset: match.index,
          endOffset: match.index + match[0].length,
          nodeKey: context.node.getKey(),
          paragraphIndex: context.paragraphIndex,
        });
      }
    }

    return issues;
  },
};
