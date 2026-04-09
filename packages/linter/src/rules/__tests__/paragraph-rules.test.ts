import type { ParagraphLintContext } from "../../core/types";

import { boldRequirementsRule } from "../bold-requirements";
import {
  PARAGRAPH_LIMITS,
  paragraphCharacterLimitRule,
} from "../paragraph-character-limit";
import { describe, expect, it } from "bun:test";

function createParagraphContext(
  text: string,
  overrides: Partial<ParagraphLintContext> = {},
): ParagraphLintContext {
  return {
    fullText: text,
    blockIndex: 0,
    allBlocks: [text],
    isIntroductionSection: false,
    introductionParagraphIndex: -1,
    boldRanges: [],
    paragraphPosition: { startOffset: 0, endOffset: text.length },
    ...overrides,
  };
}

describe("paragraph-character-limit", () => {
  describe("PARAGRAPH_LIMITS constant", () => {
    it("has intro paragraph 0 limit of 200", () => {
      expect(PARAGRAPH_LIMITS.intro[0]).toBe(200);
    });

    it("has intro paragraph 1 limit of 300", () => {
      expect(PARAGRAPH_LIMITS.intro[1]).toBe(300);
    });

    it("has intro paragraph 2 limit of 250", () => {
      expect(PARAGRAPH_LIMITS.intro[2]).toBe(250);
    });

    it("has default limit of 300", () => {
      expect(PARAGRAPH_LIMITS.default).toBe(300);
    });
  });

  describe("rule properties", () => {
    it("has canFormat: false (unfixable)", () => {
      expect(paragraphCharacterLimitRule.canFormat).toBe(false);
    });

    it("has correct rule id", () => {
      expect(paragraphCharacterLimitRule.id).toBe("paragraph-character-limit");
    });

    it("has no format function", () => {
      expect(paragraphCharacterLimitRule.format).toBeUndefined();
    });

    it("has severity info", () => {
      expect(paragraphCharacterLimitRule.severity).toBe("info");
    });
  });

  describe("intro paragraph 0 (200 char limit)", () => {
    it("returns no issue for text under 200 chars", () => {
      const text = "a".repeat(199);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns no issue for text exactly at 200 chars", () => {
      const text = "a".repeat(200);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue for text exceeding 200 chars", () => {
      const text = "a".repeat(201);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].ruleId).toBe("paragraph-character-limit");
      expect(issues[0].message).toContain("Paragraph 1");
      expect(issues[0].message).toContain("200 characters");
      expect(issues[0].message).toContain("201 chars");
      expect(issues[0].startOffset).toBe(200);
      expect(issues[0].endOffset).toBe(201);
      expect(issues[0].canFormat).toBe(false);
    });
  });

  describe("intro paragraph 1 (300 char limit)", () => {
    it("returns no issue for text under 300 chars", () => {
      const text = "a".repeat(299);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 1,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue for text exceeding 300 chars", () => {
      const text = "a".repeat(301);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 1,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].message).toContain("Paragraph 2");
      expect(issues[0].message).toContain("300 characters");
      expect(issues[0].message).toContain("301 chars");
      expect(issues[0].startOffset).toBe(300);
      expect(issues[0].endOffset).toBe(301);
    });
  });

  describe("intro paragraph 2 (250 char limit)", () => {
    it("returns no issue for text under 250 chars", () => {
      const text = "a".repeat(249);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 2,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue for text exceeding 250 chars", () => {
      const text = "a".repeat(251);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 2,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].message).toContain("Paragraph 3");
      expect(issues[0].message).toContain("250 characters");
      expect(issues[0].message).toContain("251 chars");
      expect(issues[0].startOffset).toBe(250);
      expect(issues[0].endOffset).toBe(251);
    });
  });

  describe("non-intro paragraphs (300 char limit)", () => {
    it("returns no issue for text under 300 chars", () => {
      const text = "a".repeat(300);
      const context = createParagraphContext(text, {
        isIntroductionSection: false,
        introductionParagraphIndex: -1,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue for text exceeding 300 chars", () => {
      const text = "a".repeat(301);
      const context = createParagraphContext(text, {
        isIntroductionSection: false,
        introductionParagraphIndex: -1,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].message).toContain("Consider shortening");
      expect(issues[0].startOffset).toBe(300);
      expect(issues[0].endOffset).toBe(301);
    });
  });

  describe("edge cases", () => {
    it("returns no issue for empty paragraph", () => {
      const text = "";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("all issues have canFormat: false", () => {
      const text = "a".repeat(500);
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
      });
      const issues = paragraphCharacterLimitRule.check(text, context);

      for (const issue of issues) {
        expect(issue.canFormat).toBe(false);
      }
    });
  });
});

describe("bold-requirements", () => {
  describe("rule properties", () => {
    it("has canFormat: false (unfixable)", () => {
      expect(boldRequirementsRule.canFormat).toBe(false);
    });

    it("has correct rule id", () => {
      expect(boldRequirementsRule.id).toBe("bold-requirements");
    });

    it("has no format function", () => {
      expect(boldRequirementsRule.format).toBeUndefined();
    });
  });

  describe("intro paragraph 0 (NO bold allowed)", () => {
    it("returns no issue when no bold present", () => {
      const text = "This is plain text without any bold.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
        boldRanges: [],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue when bold is present", () => {
      const text = "This has bold text in it.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
        boldRanges: [{ start: 9, end: 13 }], // "bold"
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].ruleId).toBe("bold-requirements");
      expect(issues[0].message).toContain("Intro Paragraph 1");
      expect(issues[0].message).toContain("should not contain bold");
      expect(issues[0].severity).toBe("error");
      expect(issues[0].startOffset).toBe(9);
      expect(issues[0].endOffset).toBe(13);
      expect(issues[0].canFormat).toBe(false);
    });

    it("returns issue for each bold range when multiple bold present", () => {
      const text = "Multiple bold segments here.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
        boldRanges: [
          { start: 9, end: 13 }, // "bold"
          { start: 14, end: 22 }, // "segments"
        ],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(2);
      expect(issues[0].startOffset).toBe(9);
      expect(issues[0].endOffset).toBe(13);
      expect(issues[1].startOffset).toBe(14);
      expect(issues[1].endOffset).toBe(22);
    });
  });

  describe("intro paragraph 1 (MUST have bold)", () => {
    it("returns no issue when bold is present", () => {
      const text = "This has bold text in it.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 1,
        boldRanges: [{ start: 9, end: 13 }],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue when no bold present", () => {
      const text = "This is plain text without any bold.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 1,
        boldRanges: [],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].ruleId).toBe("bold-requirements");
      expect(issues[0].message).toContain("Intro Paragraph 2");
      expect(issues[0].message).toContain("must contain a bold sentence");
      expect(issues[0].severity).toBe("warning");
      expect(issues[0].startOffset).toBe(0);
      expect(issues[0].endOffset).toBe(text.length);
      expect(issues[0].canFormat).toBe(false);
    });
  });

  describe("intro paragraph 2 (NO bold allowed)", () => {
    it("returns no issue when no bold present", () => {
      const text = "This is plain text.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 2,
        boldRanges: [],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns issue when bold is present", () => {
      const text = "This has bold text in it.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 2,
        boldRanges: [{ start: 9, end: 13 }],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].message).toContain("Intro Paragraph 3");
      expect(issues[0].message).toContain("should not contain bold");
      expect(issues[0].severity).toBe("error");
    });
  });

  describe("non-intro paragraphs (no requirements)", () => {
    it("returns no issues even with bold present", () => {
      const text = "Non-intro with bold text.";
      const context = createParagraphContext(text, {
        isIntroductionSection: false,
        introductionParagraphIndex: -1,
        boldRanges: [{ start: 14, end: 18 }],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("returns no issues without bold", () => {
      const text = "Non-intro without bold.";
      const context = createParagraphContext(text, {
        isIntroductionSection: false,
        introductionParagraphIndex: -1,
        boldRanges: [],
      });
      const issues = boldRequirementsRule.check(text, context);

      expect(issues.length).toBe(0);
    });
  });

  describe("edge cases", () => {
    it("all issues have canFormat: false", () => {
      const text = "This has bold and more bold.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
        boldRanges: [
          { start: 9, end: 13 },
          { start: 23, end: 27 },
        ],
      });
      const issues = boldRequirementsRule.check(text, context);

      for (const issue of issues) {
        expect(issue.canFormat).toBe(false);
      }
    });

    it("handles intro index beyond defined rules (uses default - no requirements)", () => {
      const text = "Fourth intro paragraph with bold.";
      const context = createParagraphContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 3, // Beyond defined rules
        boldRanges: [{ start: 27, end: 31 }],
      });
      const issues = boldRequirementsRule.check(text, context);

      // No specific rule for index 3+, so no issues
      expect(issues.length).toBe(0);
    });
  });
});
