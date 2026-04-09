import type { LintContext, LintIssue, LintRule } from "../core/types";

/**
 * Bold requirements per introduction paragraph position:
 * - Index 0 (1st): NO bold allowed
 * - Index 1 (2nd): MUST have bold
 * - Index 2 (3rd): NO bold allowed
 * - Index 3+: No requirements
 */
type BoldRequirement = "no-bold" | "must-have-bold" | "none";

const INTRO_BOLD_REQUIREMENTS: BoldRequirement[] = [
  "no-bold", // Intro 0: NO bold allowed
  "must-have-bold", // Intro 1: MUST have bold
  "no-bold", // Intro 2: NO bold allowed
];

/**
 * Type guard to check if context has paragraph-specific properties
 */
function isParagraphContext(context: LintContext): context is LintContext & {
  isIntroductionSection: boolean;
  introductionParagraphIndex: number;
  boldRanges: Array<{ start: number; end: number }>;
} {
  return (
    "isIntroductionSection" in context &&
    "introductionParagraphIndex" in context &&
    "boldRanges" in context
  );
}

export const boldRequirementsRule: LintRule = {
  id: "bold-requirements",
  name: "Bold Requirements",
  description:
    "Checks bold formatting requirements for introduction paragraphs",
  severity: "error",
  defaultEnabled: true,
  canFormat: false, // Unfixable - requires human judgment
  options: {},
  check: (text: string, context: LintContext): LintIssue[] => {
    // Only applies to introduction paragraphs with paragraph context
    if (!isParagraphContext(context) || !context.isIntroductionSection) {
      return [];
    }

    const index = context.introductionParagraphIndex;
    const boldRanges = context.boldRanges;
    const hasBold = boldRanges.length > 0;

    // Get requirement for this intro paragraph position
    const requirement: BoldRequirement =
      index >= 0 && index < INTRO_BOLD_REQUIREMENTS.length
        ? INTRO_BOLD_REQUIREMENTS[index]
        : "none";

    // Human-readable paragraph number (1-indexed)
    const paragraphNum = index + 1;

    const issues: LintIssue[] = [];

    if (requirement === "no-bold" && hasBold) {
      // Create an issue for each bold range
      for (const range of boldRanges) {
        issues.push({
          ruleId: "bold-requirements",
          ruleName: "Bold Requirements",
          message: `Intro Paragraph ${paragraphNum} should not contain bold text`,
          severity: "error",
          startOffset: range.start,
          endOffset: range.end,
          canFormat: false,
        });
      }
    } else if (requirement === "must-have-bold" && !hasBold) {
      // Single issue spanning the whole paragraph
      issues.push({
        ruleId: "bold-requirements",
        ruleName: "Bold Requirements",
        message: `Intro Paragraph ${paragraphNum} must contain a bold sentence`,
        severity: "warning",
        startOffset: 0,
        endOffset: text.length,
        canFormat: false,
      });
    }

    return issues;
  },
  // No format function - unfixable rule
};
