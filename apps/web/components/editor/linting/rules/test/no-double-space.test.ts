import { describe, expect, test } from "vitest";

import { noDoubleSpacesRule } from "../no-double-space";
import { createMockContext } from "./utils";

describe("noDoubleSpacesRule", () => {
  describe("check function", () => {
    test("should return empty array for text without double spaces", () => {
      const text = "Hello world, this is a normal sentence.";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toEqual([]);
    });

    test("should detect two consecutive regular spaces", () => {
      const text = "Hello  world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        ruleId: "no-double-spaces",
        ruleName: "No Double Spaces",
        message: "Found 2 consecutive spaces",
        severity: "error",
        startOffset: 5,
        endOffset: 7,
        nodeKey: "test-node-key",
        paragraphIndex: 0,
      });
    });

    test("should detect three or more consecutive spaces", () => {
      const text = "Hello   world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe("Found 3 consecutive spaces");
      expect(issues[0].startOffset).toBe(5);
      expect(issues[0].endOffset).toBe(8);
    });

    test("should detect non-breaking spaces (\\u00A0)", () => {
      const text = "Hello\u00A0\u00A0world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe("Found 2 consecutive spaces");
    });

    test("should detect mixed regular and non-breaking spaces", () => {
      const text = "Hello \u00A0world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe("Found 2 consecutive spaces");
    });

    test("should detect multiple occurrences of double spaces", () => {
      const text = "Hello  world  again";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(2);
      expect(issues[0].startOffset).toBe(5);
      expect(issues[0].endOffset).toBe(7);
      expect(issues[1].startOffset).toBe(12);
      expect(issues[1].endOffset).toBe(14);
    });

    test("should detect double spaces at the beginning of text", () => {
      const text = "  Hello world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(0);
      expect(issues[0].endOffset).toBe(2);
    });

    test("should detect double spaces at the end of text", () => {
      const text = "Hello world  ";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(11);
      expect(issues[0].endOffset).toBe(13);
    });

    test("should handle string with only spaces", () => {
      const text = "   ";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].message).toBe("Found 3 consecutive spaces");
    });
  });

  describe("format function", () => {
    test("should replace double spaces with single space", () => {
      const text = "Hello  world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noDoubleSpacesRule.format).toBeDefined();
      const formatted = noDoubleSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should replace triple spaces with single space", () => {
      const text = "Hello   world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noDoubleSpacesRule.format).toBeDefined();
      const formatted = noDoubleSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should handle formatting at the beginning of text", () => {
      const text = "  Hello world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noDoubleSpacesRule.format).toBeDefined();
      const formatted = noDoubleSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe(" Hello world");
    });

    test("should handle formatting at the end of text", () => {
      const text = "Hello world  ";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noDoubleSpacesRule.format).toBeDefined();
      const formatted = noDoubleSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world ");
    });

    test("should format non-breaking spaces correctly", () => {
      const text = "Hello\u00A0\u00A0world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noDoubleSpacesRule.format).toBeDefined();
      const formatted = noDoubleSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should format mixed spaces correctly", () => {
      const text = "Hello \u00A0world";
      const context = createMockContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noDoubleSpacesRule.format).toBeDefined();
      const formatted = noDoubleSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });
  });
});
