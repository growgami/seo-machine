import type { RuleRegistry } from "../core/registry";
import type { ParagraphLintContext } from "../core/types";

import { parseMarkdownParagraphs } from "../adapters";
import { lintText } from "../core/engine";
import { format } from "../core/format";
import { createRuleRegistry } from "../core/registry";
import {
  boldRequirementsRule,
  builtInRules,
  PARAGRAPH_LIMITS,
  paragraphCharacterLimitRule,
} from "../rules";
import { beforeEach, describe, expect, it } from "bun:test";

describe("markdown integration", () => {
  let registry: RuleRegistry;

  beforeEach(() => {
    registry = createRuleRegistry();
    for (const rule of builtInRules) {
      registry.register(rule);
    }
  });

  describe("full markdown linting workflow", () => {
    it("lints markdown document with multiple issues", () => {
      // Create markdown with:
      // - Double spaces (fixable)
      // - Em-dash (fixable)
      // - Intro paragraph 1 over 200 chars
      // - Intro paragraph 2 without bold
      const markdown = `This is  the first paragraph that needs to be longer than two hundred characters to trigger the character limit rule. We will keep adding more text here to make sure it exceeds the limit for the first introduction paragraph which is set to 200 characters.

This is the second paragraph which should have bold text but it does not have any bold formatting at all.

## First Heading

Body content here\u2014with em-dash.`;

      // Parse markdown into paragraph contexts
      const paragraphs = parseMarkdownParagraphs(markdown);

      // Should have 3 paragraphs: 2 intro + 1 body
      expect(paragraphs.length).toBe(3);

      // Collect all issues from paragraph linting
      const allIssues: Array<{
        ruleId: string;
        message: string;
        paragraphIndex: number;
      }> = [];

      for (let i = 0; i < paragraphs.length; i++) {
        const para = paragraphs[i];
        const paragraphContext: ParagraphLintContext = {
          fullText: markdown,
          blockIndex: i,
          allBlocks: paragraphs.map((p) => p.text),
          isIntroductionSection: para.isIntroductionSection,
          introductionParagraphIndex: para.introductionParagraphIndex,
          boldRanges: para.boldRanges,
          paragraphPosition: {
            startOffset: para.position.startOffset,
            endOffset: para.position.endOffset,
          },
        };

        const issues = lintText(para.text, paragraphContext, { registry });
        for (const issue of issues) {
          allIssues.push({
            ruleId: issue.ruleId,
            message: issue.message,
            paragraphIndex: i,
          });
        }
      }

      // Should find character limit issue in first paragraph
      const charLimitIssues = allIssues.filter(
        (i) => i.ruleId === "paragraph-character-limit",
      );
      expect(charLimitIssues.length).toBe(1);
      expect(charLimitIssues[0].paragraphIndex).toBe(0);

      // Should find bold requirement issue in second paragraph
      const boldIssues = allIssues.filter(
        (i) => i.ruleId === "bold-requirements",
      );
      expect(boldIssues.length).toBe(1);
      expect(boldIssues[0].paragraphIndex).toBe(1);
      expect(boldIssues[0].message).toContain("must contain a bold sentence");

      // Should find em-dash issue in body paragraph
      const emDashIssues = allIssues.filter((i) => i.ruleId === "no-em-dash");
      expect(emDashIssues.length).toBe(1);
      expect(emDashIssues[0].paragraphIndex).toBe(2);
    });

    it("format fixes text issues before paragraph linting", () => {
      const markdown = `This is  a paragraph with  double spaces.

Second paragraph here.

## Heading

Body  text here.`;

      // Run format first
      const formatResult = format(markdown, { registry });

      // Verify double spaces fixed
      expect(formatResult.text).not.toContain("  ");
      expect(
        formatResult.appliedFixes.some((f) => f.ruleId === "no-double-spaces"),
      ).toBe(true);

      // Parse formatted markdown for paragraph linting
      const paragraphs = parseMarkdownParagraphs(formatResult.text);

      // Paragraph rules should still run on formatted text
      expect(paragraphs.length).toBe(3);

      // Each paragraph should be cleanly formatted
      for (const para of paragraphs) {
        expect(para.text).not.toContain("  ");
      }
    });
  });

  describe("bold requirements in intro section", () => {
    it("detects bold requirements violations", () => {
      const markdown = `First paragraph with **bold** text.

Second paragraph without bold.

Third paragraph with **unwanted** bold.

## First Heading

Body paragraph **bold ok here**.`;

      const paragraphs = parseMarkdownParagraphs(markdown);

      // Should have 4 paragraphs: 3 intro + 1 body
      expect(paragraphs.length).toBe(4);

      // Verify intro sections marked correctly
      expect(paragraphs[0].isIntroductionSection).toBe(true);
      expect(paragraphs[0].introductionParagraphIndex).toBe(0);
      expect(paragraphs[1].isIntroductionSection).toBe(true);
      expect(paragraphs[1].introductionParagraphIndex).toBe(1);
      expect(paragraphs[2].isIntroductionSection).toBe(true);
      expect(paragraphs[2].introductionParagraphIndex).toBe(2);
      expect(paragraphs[3].isIntroductionSection).toBe(false);

      // Lint each paragraph for bold requirements
      const boldIssues: Array<{
        paragraphIndex: number;
        message: string;
      }> = [];

      for (let i = 0; i < paragraphs.length; i++) {
        const para = paragraphs[i];
        const context: ParagraphLintContext = {
          fullText: markdown,
          blockIndex: i,
          allBlocks: paragraphs.map((p) => p.text),
          isIntroductionSection: para.isIntroductionSection,
          introductionParagraphIndex: para.introductionParagraphIndex,
          boldRanges: para.boldRanges,
          paragraphPosition: {
            startOffset: para.position.startOffset,
            endOffset: para.position.endOffset,
          },
        };

        const issues = lintText(para.text, context, { registry });
        const boldRequirementIssues = issues.filter(
          (issue) => issue.ruleId === "bold-requirements",
        );
        for (const issue of boldRequirementIssues) {
          boldIssues.push({
            paragraphIndex: i,
            message: issue.message,
          });
        }
      }

      // Intro para 0: bold NOT allowed but has bold
      const para0Issues = boldIssues.filter((i) => i.paragraphIndex === 0);
      expect(para0Issues.length).toBe(1);
      expect(para0Issues[0].message).toContain("should not contain bold");

      // Intro para 1: MUST have bold but doesn't
      const para1Issues = boldIssues.filter((i) => i.paragraphIndex === 1);
      expect(para1Issues.length).toBe(1);
      expect(para1Issues[0].message).toContain("must contain a bold sentence");

      // Intro para 2: bold NOT allowed but has bold
      const para2Issues = boldIssues.filter((i) => i.paragraphIndex === 2);
      expect(para2Issues.length).toBe(1);
      expect(para2Issues[0].message).toContain("should not contain bold");

      // Body para: no bold requirements
      const para3Issues = boldIssues.filter((i) => i.paragraphIndex === 3);
      expect(para3Issues.length).toBe(0);
    });
  });

  describe("introduction section boundaries", () => {
    it("marks no paragraphs as introduction when starting with heading", () => {
      const markdown = `## Title

Body paragraph one.

Body paragraph two.`;

      const paragraphs = parseMarkdownParagraphs(markdown);

      // All paragraphs should NOT be introduction
      for (const para of paragraphs) {
        expect(para.isIntroductionSection).toBe(false);
        expect(para.introductionParagraphIndex).toBe(-1);
      }
    });

    it("marks all paragraphs as introduction when no headings", () => {
      const markdown = `First paragraph here.

Second paragraph here.

Third paragraph here.`;

      const paragraphs = parseMarkdownParagraphs(markdown);

      // All paragraphs should be introduction
      expect(paragraphs.length).toBe(3);
      expect(paragraphs[0].isIntroductionSection).toBe(true);
      expect(paragraphs[0].introductionParagraphIndex).toBe(0);
      expect(paragraphs[1].isIntroductionSection).toBe(true);
      expect(paragraphs[1].introductionParagraphIndex).toBe(1);
      expect(paragraphs[2].isIntroductionSection).toBe(true);
      expect(paragraphs[2].introductionParagraphIndex).toBe(2);
    });
  });

  describe("paragraph character limits", () => {
    it("exports correct limit values", () => {
      expect(PARAGRAPH_LIMITS.intro[0]).toBe(200);
      expect(PARAGRAPH_LIMITS.intro[1]).toBe(300);
      expect(PARAGRAPH_LIMITS.intro[2]).toBe(250);
      expect(PARAGRAPH_LIMITS.default).toBe(300);
    });

    it("detects character limit violations per position", () => {
      // Create intro paragraph 0 that exceeds 200 chars
      const longPara0 = "A".repeat(201);
      // Create intro paragraph 1 that is under 300 chars
      const shortPara1 = "B".repeat(100);
      // Create intro paragraph 2 that exceeds 250 chars
      const longPara2 = "C".repeat(251);

      const markdown = `${longPara0}

${shortPara1}

${longPara2}

## Heading

Body text.`;

      const paragraphs = parseMarkdownParagraphs(markdown);

      const charLimitIssues: Array<{
        paragraphIndex: number;
        message: string;
      }> = [];

      for (let i = 0; i < paragraphs.length; i++) {
        const para = paragraphs[i];
        const context: ParagraphLintContext = {
          fullText: markdown,
          blockIndex: i,
          allBlocks: paragraphs.map((p) => p.text),
          isIntroductionSection: para.isIntroductionSection,
          introductionParagraphIndex: para.introductionParagraphIndex,
          boldRanges: para.boldRanges,
          paragraphPosition: {
            startOffset: para.position.startOffset,
            endOffset: para.position.endOffset,
          },
        };

        const issues = lintText(para.text, context, { registry });
        const limitIssues = issues.filter(
          (issue) => issue.ruleId === "paragraph-character-limit",
        );
        for (const issue of limitIssues) {
          charLimitIssues.push({
            paragraphIndex: i,
            message: issue.message,
          });
        }
      }

      // Para 0: exceeds 200 limit
      const para0Issues = charLimitIssues.filter((i) => i.paragraphIndex === 0);
      expect(para0Issues.length).toBe(1);
      expect(para0Issues[0].message).toContain("exceeds 200 characters");

      // Para 1: under 300 limit (no issue)
      const para1Issues = charLimitIssues.filter((i) => i.paragraphIndex === 1);
      expect(para1Issues.length).toBe(0);

      // Para 2: exceeds 250 limit
      const para2Issues = charLimitIssues.filter((i) => i.paragraphIndex === 2);
      expect(para2Issues.length).toBe(1);
      expect(para2Issues[0].message).toContain("exceeds 250 characters");
    });
  });

  describe("builtInRules", () => {
    it("contains all 9 rules", () => {
      expect(builtInRules.length).toBe(9);
    });

    it("includes all expected rule IDs", () => {
      const ruleIds = builtInRules.map((r) => r.id);

      // Fixable rules
      expect(ruleIds).toContain("no-double-spaces");
      expect(ruleIds).toContain("no-trailing-spaces");
      expect(ruleIds).toContain("no-em-dash");

      // Unfixable rules
      expect(ruleIds).toContain("no-banned-keywords");
      expect(ruleIds).toContain("keyword-preferences");
      expect(ruleIds).toContain("sentence-word-limit");

      // Paragraph-aware rules
      expect(ruleIds).toContain("paragraph-character-limit");
      expect(ruleIds).toContain("bold-requirements");
    });

    it("paragraph rules are marked as unfixable", () => {
      expect(paragraphCharacterLimitRule.canFormat).toBe(false);
      expect(boldRequirementsRule.canFormat).toBe(false);
    });
  });
});
