import type { LintIssue, LintRule, LintRuleContext } from "../types";
import { $isTextNode } from "lexical";

/**
 * Get the ranges of bold text in a node
 * Returns array of {startOffset, endOffset} for each bold section
 */
function getBoldTextRanges(
  node: LintRuleContext["node"],
): { startOffset: number; endOffset: number }[] {
  const ranges: { startOffset: number; endOffset: number }[] = [];
  let currentOffset = 0;

  function traverse(n: LintRuleContext["node"]) {
    if ($isTextNode(n)) {
      const textLength = n.getTextContent().length;
      if (n.hasFormat("bold")) {
        ranges.push({
          startOffset: currentOffset,
          endOffset: currentOffset + textLength,
        });
      }
      currentOffset += textLength;
    } else if ("getChildren" in n && typeof n.getChildren === "function") {
      const children = n.getChildren();
      for (const child of children) {
        traverse(child as LintRuleContext["node"]);
      }
    }
  }

  traverse(node);
  return ranges;
}

/**
 * Create no-bold-text issues for each bold section found in the node
 */
function createNoBoldTextIssues(
  node: LintRuleContext["node"],
  context: LintRuleContext,
  issues: LintIssue[],
  paragraphNumber: number,
): void {
  const boldRanges = getBoldTextRanges(node);
  for (const range of boldRanges) {
    issues.push({
      ruleId: "no-bold-text",
      ruleName: "No Bold Text",
      message: `Intro Paragraph ${paragraphNumber} should not contain bold text`,
      severity: "error",
      startOffset: range.startOffset,
      endOffset: range.endOffset,
      nodeKey: context.node.getKey(),
      paragraphIndex: context.paragraphIndex,
      canFormat: true,
    });
  }
}

/**
 * Check if the node contains bold text by examining child TextNodes
 */
function hasBoldText(node: LintRuleContext["node"]): boolean {
  // Check if node has children method (ElementNode)
  if ("getChildren" in node && typeof node.getChildren === "function") {
    const children = node.getChildren();
    for (const child of children) {
      if ($isTextNode(child)) {
        // Check if TextNode has bold format (format is a bitmask, 1 = bold)
        if (child.hasFormat("bold")) {
          return true;
        }
      }
      // Recursively check nested nodes
      if (hasBoldText(child as LintRuleContext["node"])) {
        return true;
      }
    }
  }
  return false;
}

// Configuration for paragraph limits
const PARAGRAPH_LIMITS = {
  default: 300,
  intro: {
    0: 200, // 1st paragraph
    1: 300, // 2nd paragraph
    2: 250, // 3rd paragraph
  },
};

export const paragraphRules: LintRule = {
  id: "paragraph-rules",
  name: "Paragraph Rules",
  description:
    "Checks paragraph character limits and formatting requirements for introduction section",
  severity: "info",
  defaultEnabled: true,
  canFormat: false,
  check: (text: string, context: LintRuleContext): LintIssue[] => {
    const issues: LintIssue[] = [];
    const charCount = text.length;
    const {
      isIntroductionSection,
      introductionParagraphIndex,
      isLastIntroductionParagraph: _isLastIntroductionParagraph,
      node,
    } = context;

    // Skip empty paragraphs
    if (charCount === 0) {
      return issues;
    }

    if (isIntroductionSection) {
      const introIndex = introductionParagraphIndex;

      // Check character limits and bold requirements for intro paragraphs
      if (introIndex === 0) {
        // 1st paragraph: 200 chars, NO BOLD
        if (charCount > PARAGRAPH_LIMITS.intro[0]) {
          issues.push({
            ruleId: "paragraph-character-limit",
            ruleName: "Paragraph Character Limit",
            message: `Paragraph 1 exceeds ${PARAGRAPH_LIMITS.intro[0]} characters (${charCount} chars)`,
            severity: "info",
            startOffset: PARAGRAPH_LIMITS.intro[0],
            endOffset: charCount,
            nodeKey: context.node.getKey(),
            paragraphIndex: context.paragraphIndex,
          });
        }
        // Check for bold text - not allowed in paragraph 1
        createNoBoldTextIssues(node, context, issues, 1);
      } else if (introIndex === 1) {
        // 2nd paragraph: 300 chars, MUST contain bold
        if (charCount > PARAGRAPH_LIMITS.intro[1]) {
          issues.push({
            ruleId: "paragraph-character-limit",
            ruleName: "Paragraph Character Limit",
            message: `Paragraph 2 exceeds ${PARAGRAPH_LIMITS.intro[1]} characters (${charCount} chars)`,
            severity: "info",
            startOffset: PARAGRAPH_LIMITS.intro[1],
            endOffset: charCount,
            nodeKey: context.node.getKey(),
            paragraphIndex: context.paragraphIndex,
          });
        }
        if (!hasBoldText(node)) {
          issues.push({
            ruleId: "bold-text-required",
            ruleName: "Bold Text Required",
            message: `Intro Paragraph 2 must contain a bold sentence`,
            severity: "warning",
            startOffset: 0,
            endOffset: charCount,
            nodeKey: context.node.getKey(),
            paragraphIndex: context.paragraphIndex,
          });
        }
      } else if (introIndex === 2) {
        // 3rd paragraph: 250 chars, NO BOLD
        if (charCount > PARAGRAPH_LIMITS.intro[2]) {
          issues.push({
            ruleId: "paragraph-character-limit",
            ruleName: "Paragraph Character Limit",
            message: `Paragraph 3 exceeds ${PARAGRAPH_LIMITS.intro[2]} characters (${charCount} chars)`,
            severity: "info",
            startOffset: PARAGRAPH_LIMITS.intro[2],
            endOffset: charCount,
            nodeKey: context.node.getKey(),
            paragraphIndex: context.paragraphIndex,
          });
        }
        // Check for bold text - not allowed in paragraph 3
        createNoBoldTextIssues(node, context, issues, 3);
      }
    } else {
      // Default paragraph check (non-intro section)
      if (charCount > PARAGRAPH_LIMITS.default) {
        issues.push({
          ruleId: "paragraph-character-limit",
          ruleName: "Paragraph Character Limit",
          message: `Consider shortening paragraph or splitting to 2 paragraphs (${charCount} chars, limit: ${PARAGRAPH_LIMITS.default})`,
          severity: "info",
          startOffset: PARAGRAPH_LIMITS.default,
          endOffset: charCount,
          nodeKey: context.node.getKey(),
          paragraphIndex: context.paragraphIndex,
        });
      }
    }

    return issues;
  },
};
