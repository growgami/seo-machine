import { describe, expect, test } from "vitest";

import { paragraphRules } from "../paragraph-rules";
import { createMockContext } from "./utils";

describe("paragraphRules", () => {
  describe("default paragraph (non-introduction)", () => {
    test("should not flag paragraphs under 300 characters", () => {
      const text = "A".repeat(299);
      const context = createMockContext(text, { isIntroductionSection: false });
      const issues = paragraphRules.check(text, context);

      expect(issues).toEqual([]);
    });

    test("should flag paragraphs over 300 characters with info severity", () => {
      const text = "A".repeat(350);
      const context = createMockContext(text, { isIntroductionSection: false });
      const issues = paragraphRules.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        ruleId: "paragraph-character-limit",
        severity: "info",
        message: expect.stringContaining("splitting"),
      });
    });

    test("should not flag empty paragraphs", () => {
      const text = "";
      const context = createMockContext(text, { isIntroductionSection: false });
      const issues = paragraphRules.check(text, context);

      expect(issues).toEqual([]);
    });
  });

  describe("introduction section - paragraph 1", () => {
    test("should not flag paragraphs under 200 characters", () => {
      const text = "A".repeat(199);
      const context = createMockContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
        isLastIntroductionParagraph: false,
      });
      const issues = paragraphRules.check(text, context);

      expect(issues).toEqual([]);
    });

    test("should flag paragraphs over 200 characters", () => {
      const text = "A".repeat(250);
      const context = createMockContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 0,
        isLastIntroductionParagraph: false,
      });
      const issues = paragraphRules.check(text, context);

      const lengthIssue = issues.find((i) =>
        i.message.includes("exceeds 200 characters"),
      );
      expect(lengthIssue).toBeDefined();
      expect(lengthIssue?.severity).toBe("info");
    });
  });

  describe("introduction section - paragraph 2", () => {
    test("should flag paragraphs over 300 characters", () => {
      const text = "A".repeat(350);
      const context = createMockContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 1,
        isLastIntroductionParagraph: false,
      });
      const issues = paragraphRules.check(text, context);

      const lengthIssue = issues.find((i) =>
        i.message.includes("exceeds 300 characters"),
      );
      expect(lengthIssue).toBeDefined();
    });

    test("should flag missing bold text with warning severity", () => {
      const text = "This is paragraph 2 without bold text.";
      const context = createMockContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 1,
        isLastIntroductionParagraph: false,
      });
      const issues = paragraphRules.check(text, context);

      const boldIssue = issues.find((i) =>
        i.message.includes("must contain a bold sentence"),
      );
      expect(boldIssue).toBeDefined();
      expect(boldIssue?.severity).toBe("warning");
    });
  });

  describe("introduction section - paragraph 3", () => {
    test("should flag paragraphs over 250 characters", () => {
      const text = "A".repeat(280);
      const context = createMockContext(text, {
        isIntroductionSection: true,
        introductionParagraphIndex: 2,
        isLastIntroductionParagraph: false,
      });
      const issues = paragraphRules.check(text, context);

      const lengthIssue = issues.find((i) =>
        i.message.includes("exceeds 250 characters"),
      );
      expect(lengthIssue).toBeDefined();
    });
  });

  describe("rule metadata", () => {
    test("should have correct rule configuration", () => {
      expect(paragraphRules.id).toBe("paragraph-rules");
      expect(paragraphRules.name).toBe("Paragraph Rules");
      expect(paragraphRules.severity).toBe("info");
      expect(paragraphRules.defaultEnabled).toBe(true);
      // Rule-level canFormat is false since most paragraph issues can't be auto-fixed
      // However, individual no-bold-text issues have canFormat: true (tested manually)
      expect(paragraphRules.canFormat).toBe(false);
    });
  });
});
