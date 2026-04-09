import type { LintContext, LintIssue, LintRule } from "../core/types";

/**
 * Character limits for paragraphs based on position
 * - intro[0]: First intro paragraph (200 chars)
 * - intro[1]: Second intro paragraph (300 chars)
 * - intro[2]: Third intro paragraph (250 chars)
 * - default: Non-intro paragraphs (300 chars)
 */
export const PARAGRAPH_LIMITS = {
  intro: [200, 300, 250] as const,
  default: 300,
} as const;

/**
 * Type guard to check if context has paragraph-specific properties
 */
function isParagraphContext(context: LintContext): context is LintContext & {
  isIntroductionSection: boolean;
  introductionParagraphIndex: number;
} {
  return (
    "isIntroductionSection" in context &&
    "introductionParagraphIndex" in context
  );
}

export const paragraphCharacterLimitRule: LintRule = {
  id: "paragraph-character-limit",
  name: "Paragraph Character Limit",
  description: "Checks that paragraphs do not exceed character limits",
  severity: "info",
  defaultEnabled: true,
  canFormat: false, // Unfixable - requires human judgment to shorten
  options: {},
  check: (text: string, context: LintContext): LintIssue[] => {
    const charCount = text.length;

    // Empty paragraphs are valid
    if (charCount === 0) {
      return [];
    }

    // Determine the appropriate limit based on context
    let limit: number;
    let paragraphLabel: string;

    if (isParagraphContext(context) && context.isIntroductionSection) {
      const index = context.introductionParagraphIndex;
      // Use intro-specific limit if available, otherwise default
      limit =
        index >= 0 && index < PARAGRAPH_LIMITS.intro.length
          ? PARAGRAPH_LIMITS.intro[index]
          : PARAGRAPH_LIMITS.default;
      paragraphLabel = `Paragraph ${index + 1}`;
    } else {
      limit = PARAGRAPH_LIMITS.default;
      paragraphLabel = "paragraph";
    }

    // Check if text exceeds limit
    if (charCount > limit) {
      // Different message format for intro vs non-intro
      const message =
        isParagraphContext(context) && context.isIntroductionSection
          ? `${paragraphLabel} exceeds ${limit} characters (${charCount} chars)`
          : `Consider shortening paragraph (${charCount} chars exceeds ${limit} char limit)`;

      return [
        {
          ruleId: "paragraph-character-limit",
          ruleName: "Paragraph Character Limit",
          message,
          severity: "info",
          startOffset: limit, // Where excess begins
          endOffset: charCount, // Full text length
          canFormat: false,
        },
      ];
    }

    return [];
  },
  // No format function - unfixable rule
};
