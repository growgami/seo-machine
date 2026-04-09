import { describe, expect, test } from "vitest";

import { noTrailingSpacesRule } from "../no-trailing-space";
import { createMockContext } from "./utils";

describe("noTrailingSpacesRule", () => {
  describe("check function", () => {
    test("should return empty array for text without trailing spaces", () => {
      const text = "Hello world, this is a normal sentence.";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toEqual([]);
    });

    test("should detect trailing space at end of text", () => {
      const text = "Hello world ";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        ruleId: "no-trailing-spaces",
        ruleName: "No Trailing Spaces",
        message: "Trailing whitespace detected",
        severity: "error",
        startOffset: 11,
        endOffset: 12,
        nodeKey: "test-node-key",
        paragraphIndex: 0,
      });
    });

    test("should detect multiple trailing spaces", () => {
      const text = "Hello world   ";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(11);
      expect(issues[0].endOffset).toBe(14);
    });

    test("should detect trailing tabs", () => {
      const text = "Hello world\t";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(11);
      expect(issues[0].endOffset).toBe(12);
    });

    test("should detect trailing non-breaking spaces (\\u00A0)", () => {
      const text = "Hello world\u00A0";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(11);
      expect(issues[0].endOffset).toBe(12);
    });

    test("should detect mixed trailing whitespace", () => {
      const text = "Hello world \t\u00A0";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(11);
      expect(issues[0].endOffset).toBe(14);
    });

    test("should detect trailing spaces on multiple lines", () => {
      const text = "Hello world \nAnother line ";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(2);
      expect(issues[0].startOffset).toBe(11);
      expect(issues[0].endOffset).toBe(12);
      expect(issues[1].startOffset).toBe(25);
      expect(issues[1].endOffset).toBe(26);
    });

    test("should not flag spaces in the middle of text", () => {
      const text = "Hello    world";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toEqual([]);
    });

    test("should handle text with only whitespace", () => {
      const text = "   ";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(issues[0].startOffset).toBe(0);
      expect(issues[0].endOffset).toBe(3);
    });
  });

  describe("format function", () => {
    test("should remove trailing space", () => {
      const text = "Hello world ";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noTrailingSpacesRule.format).toBeDefined();
      const formatted = noTrailingSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should remove multiple trailing spaces", () => {
      const text = "Hello world   ";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noTrailingSpacesRule.format).toBeDefined();
      const formatted = noTrailingSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should remove trailing tabs", () => {
      const text = "Hello world\t\t";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noTrailingSpacesRule.format).toBeDefined();
      const formatted = noTrailingSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should remove trailing non-breaking spaces", () => {
      const text = "Hello world\u00A0\u00A0";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noTrailingSpacesRule.format).toBeDefined();
      const formatted = noTrailingSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });

    test("should remove mixed trailing whitespace", () => {
      const text = "Hello world \t\u00A0";
      const context = createMockContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues).toHaveLength(1);
      expect(noTrailingSpacesRule.format).toBeDefined();
      const formatted = noTrailingSpacesRule.format?.(text, issues[0]);
      expect(formatted).toBe("Hello world");
    });
  });
});
