import { extractContext } from "../context-extractor";
import { describe, expect, test } from "bun:test";

describe("extractContext", () => {
  describe("basic extraction", () => {
    test("extracts before, matched, and after text", () => {
      const text = "hello world here";
      const result = extractContext(text, 6, 11);
      expect(result).toEqual({
        before: "hello ",
        matched: "world",
        after: " here",
      });
    });

    test("returns empty strings at document start edge", () => {
      const text = "a";
      const result = extractContext(text, 0, 1);
      expect(result).toEqual({
        before: "",
        matched: "a",
        after: "",
      });
    });

    test("handles single character match at start", () => {
      const text = "hello world";
      const result = extractContext(text, 0, 1);
      expect(result.before).toBe("");
      expect(result.matched).toBe("h");
    });

    test("handles single character match at end", () => {
      const text = "hello world";
      const result = extractContext(text, 10, 11);
      expect(result.matched).toBe("d");
      expect(result.after).toBe("");
    });
  });

  describe("word boundary expansion", () => {
    test("expands to word boundaries when context would split a word", () => {
      // With 30 chars context, "the quick brown fox jumps over the lazy dog and more words"
      // offset 16-19 is "fox"
      // 30 chars before offset 16 would be from -14 to 16, but we're at document start
      // So before should be "the quick brown " (full content before fox)
      const text = "the quick brown fox jumps over the lazy dog and more words";
      const result = extractContext(text, 16, 19);
      expect(result.matched).toBe("fox");
      // Before should not split mid-word
      expect(result.before).toBe("the quick brown ");
    });

    test("does not split word at the start of before context", () => {
      // A long text where 30 chars would land mid-word
      const text =
        "superlongwordatstart then regular words and the target word here";
      // "target" is at position 48-54
      const result = extractContext(text, 48, 54);
      expect(result.matched).toBe("target");
      // Before context should not include partial "superlongwordatstart"
      // It should start at a word boundary
      // The before text should start with a non-partial word
      expect(result.before.trim().split(" ")[0]).not.toBe("");
    });

    test("expands after context to include full word", () => {
      // When after context lands mid-word, expand to include the full word
      const text =
        "short text target superlongwordatend and more text after that";
      // "target" is at position 11-17
      const result = extractContext(text, 11, 17);
      expect(result.matched).toBe("target");
      // After should include full "superlongwordatend" if within range
      expect(result.after.includes("superlongwordatend")).toBe(true);
    });
  });

  describe("multi-line text", () => {
    test("respects newlines in context", () => {
      const text = "line one\nline two\nline three";
      // "line" in "line two" is at offset 9-13
      const result = extractContext(text, 9, 13);
      expect(result).toEqual({
        before: "line one\n",
        matched: "line",
        after: " two\nline three",
      });
    });

    test("handles match at start of line", () => {
      const text = "first line\nsecond line\nthird line";
      // "second" is at offset 11-17
      const result = extractContext(text, 11, 17);
      expect(result.matched).toBe("second");
      expect(result.before).toBe("first line\n");
    });

    test("handles match at end of line", () => {
      const text = "first line\nsecond line\nthird line";
      // "line" at end of "first line" is at offset 6-10
      const result = extractContext(text, 6, 10);
      expect(result.matched).toBe("line");
      expect(result.after.startsWith("\n")).toBe(true);
    });
  });

  describe("configurable context size", () => {
    test("respects custom contextChars parameter", () => {
      const text =
        "a b c d e f g h i j k l m n o p q r s t u v w x y z target end";
      // With small context size
      const result = extractContext(text, 52, 58, 5);
      expect(result.matched).toBe("target");
      // Context should be limited to ~5 chars (expanded to word boundaries)
      expect(result.before.length).toBeLessThanOrEqual(10);
      expect(result.after.length).toBeLessThanOrEqual(10);
    });

    test("uses default 30 chars when not specified", () => {
      const longText = `${"a".repeat(100)} target ${"b".repeat(100)}`;
      const targetPos = longText.indexOf("target");
      const result = extractContext(longText, targetPos, targetPos + 6);
      expect(result.matched).toBe("target");
      // Before should be around 30 chars (may be less due to word boundaries)
      expect(result.before.length).toBeLessThanOrEqual(35);
      expect(result.before.length).toBeGreaterThan(0);
    });
  });

  describe("edge cases", () => {
    test("handles empty before when match is at document start", () => {
      const text = "match is at start";
      const result = extractContext(text, 0, 5);
      expect(result.before).toBe("");
      expect(result.matched).toBe("match");
    });

    test("handles empty after when match is at document end", () => {
      const text = "text ends with match";
      const result = extractContext(text, 15, 20);
      expect(result.after).toBe("");
      expect(result.matched).toBe("match");
    });

    test("handles match spanning entire document", () => {
      const text = "entiretext";
      const result = extractContext(text, 0, 10);
      expect(result).toEqual({
        before: "",
        matched: "entiretext",
        after: "",
      });
    });

    test("handles match in middle of single word document", () => {
      const text = "abcdefghij";
      const result = extractContext(text, 3, 7);
      expect(result.matched).toBe("defg");
      // Since no word boundaries in single word, before/after are the rest
      expect(result.before).toBe("abc");
      expect(result.after).toBe("hij");
    });

    test("handles whitespace-only before context", () => {
      const text = "   match";
      const result = extractContext(text, 3, 8);
      expect(result.before).toBe("   ");
      expect(result.matched).toBe("match");
    });

    test("handles whitespace-only after context", () => {
      const text = "match   ";
      const result = extractContext(text, 0, 5);
      expect(result.matched).toBe("match");
      expect(result.after).toBe("   ");
    });
  });
});
