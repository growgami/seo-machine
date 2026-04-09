import { describe, expect, test } from "vitest";

import {
  DEFAULT_BANNED_KEYWORDS,
  noBannedKeywordsRule,
} from "../no-banned-keywords";
import { createMockContext } from "./utils";

describe("noBannedKeywordsRule", () => {
  describe("check function", () => {
    test("should return empty array for text without banned keywords", () => {
      const text = "This is a normal sentence without any flagged words.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toEqual([]);
    });

    test("should detect 'revolutionary' keyword", () => {
      const text = "This is a revolutionary product.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        ruleId: "no-banned-keywords",
        ruleName: "No Banned Keywords",
        message: 'Avoid using "revolutionary" - consider alternative phrasing',
        severity: "warning",
        startOffset: 10,
        endOffset: 23,
        nodeKey: "test-node-key",
        paragraphIndex: 0,
      });
    });

    test("should detect 'game-changing' keyword", () => {
      const text = "This is a game-changing feature.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "game-changing" - consider alternative phrasing',
      );
    });

    test("should detect 'web3' keyword", () => {
      const text = "Web3 is the future of the internet.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "Web3" - consider alternative phrasing',
      );
    });

    test("should detect 'degens' keyword", () => {
      const text = "The degens are buying.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "degens" - consider alternative phrasing',
      );
    });

    test("should detect 'blockchain-powered' keyword", () => {
      const text = "Our blockchain-powered solution.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "blockchain-powered" - consider alternative phrasing',
      );
    });

    test("should be case-insensitive", () => {
      const text = "This is REVOLUTIONARY and Disruptive.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(2);
      expect(issues[0].message).toBe(
        'Avoid using "REVOLUTIONARY" - consider alternative phrasing',
      );
      expect(issues[1].message).toBe(
        'Avoid using "Disruptive" - consider alternative phrasing',
      );
    });

    test("should detect multiple banned keywords in same text", () => {
      const text = "This revolutionary, game-changing, disruptive product.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(3);
    });

    test("should not match partial words", () => {
      const text = "The revolutionaries were disruptive.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      // "revolutionaries" should not match "revolutionary"
      // but "disruptive" should match
      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "disruptive" - consider alternative phrasing',
      );
    });

    test("should detect all default banned keywords", () => {
      for (const keyword of DEFAULT_BANNED_KEYWORDS) {
        const text = `This is a ${keyword} example.`;
        const context = createMockContext(text);
        const issues = noBannedKeywordsRule.check(text, context);

        expect(issues).toHaveLength(1);
        expect(issues[0].startOffset).toBe(10);
        expect(issues[0].endOffset).toBe(10 + keyword.length);
      }
    });

    test("should detect keyword at the beginning of text", () => {
      const text = "Revolutionary ideas are here.";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(0);
      expect(issues[0].endOffset).toBe(13);
    });

    test("should detect keyword at the end of text", () => {
      const text = "This is next-gen";
      const context = createMockContext(text);
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(8);
      expect(issues[0].endOffset).toBe(16);
    });
  });

  describe("rule metadata", () => {
    test("should have correct rule properties", () => {
      expect(noBannedKeywordsRule.id).toBe("no-banned-keywords");
      expect(noBannedKeywordsRule.name).toBe("No Banned Keywords");
      expect(noBannedKeywordsRule.severity).toBe("warning");
      expect(noBannedKeywordsRule.defaultEnabled).toBe(true);
      expect(noBannedKeywordsRule.canFormat).toBe(false);
    });
  });

  describe("default keywords list", () => {
    test("should contain expected keywords", () => {
      expect(DEFAULT_BANNED_KEYWORDS).toContain("revolutionary");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("game-changing");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("disruptive");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("web3");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("apes");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("bagholders");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("degens");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("next-gen");
      expect(DEFAULT_BANNED_KEYWORDS).toContain("blockchain-powered");
    });

    test("should have 9 default keywords", () => {
      expect(DEFAULT_BANNED_KEYWORDS).toHaveLength(9);
    });
  });

  describe("additionalKeywords option", () => {
    test("should detect additional keywords when configured", () => {
      const text = "The hodlers are buying.";
      const context = createMockContext(text, {
        options: { additionalKeywords: ["hodlers", "moon"] },
      });
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "hodlers" - consider alternative phrasing',
      );
    });

    test("should still detect default keywords with additional keywords", () => {
      const text = "This revolutionary hodl strategy.";
      const context = createMockContext(text, {
        options: { additionalKeywords: ["hodl"] },
      });
      const issues = noBannedKeywordsRule.check(text, context);

      expect(issues).toHaveLength(2);
    });

    test("should work with keywords override", () => {
      const text = "The revolutionary custom keyword here.";
      const context = createMockContext(text, {
        options: { keywords: ["custom"] },
      });
      const issues = noBannedKeywordsRule.check(text, context);

      // Should only find "custom", not "revolutionary" since keywords overrides defaults
      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe(
        'Avoid using "custom" - consider alternative phrasing',
      );
    });
  });
});
