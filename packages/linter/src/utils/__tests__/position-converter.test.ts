import { createPositionConverter } from "../position-converter";
import { describe, expect, test } from "bun:test";

describe("createPositionConverter", () => {
  describe("single line text", () => {
    test("converts offset to 1-based line and column", () => {
      const convert = createPositionConverter("hello world");
      const result = convert(5);
      expect(result).toEqual({
        offset: 5,
        line: 1,
        column: 6,
      });
    });

    test("handles offset 0 at start of file", () => {
      const convert = createPositionConverter("hello world");
      const result = convert(0);
      expect(result).toEqual({
        offset: 0,
        line: 1,
        column: 1,
      });
    });

    test("handles offset at end of single line", () => {
      const convert = createPositionConverter("hello");
      const result = convert(5);
      expect(result).toEqual({
        offset: 5,
        line: 1,
        column: 6,
      });
    });
  });

  describe("multi-line text", () => {
    test("converts offset on second line", () => {
      const convert = createPositionConverter("hello\nworld");
      // offset 6 is 'w' at start of second line
      const result = convert(6);
      expect(result).toEqual({
        offset: 6,
        line: 2,
        column: 1,
      });
    });

    test("converts offset on third line", () => {
      const convert = createPositionConverter("hello\nworld\nfoo");
      // offset 12 is 'f' at start of third line
      const result = convert(12);
      expect(result).toEqual({
        offset: 12,
        line: 3,
        column: 1,
      });
    });

    test("handles offset at end of line (before newline)", () => {
      const convert = createPositionConverter("hello\nworld");
      // offset 5 is the last character of first line (before \n)
      const result = convert(5);
      expect(result).toEqual({
        offset: 5,
        line: 1,
        column: 6,
      });
    });

    test("handles offset in middle of line", () => {
      const convert = createPositionConverter(
        "first line\nsecond line\nthird line",
      );
      // offset 14 is 'c' in "second" (line 2, column 4)
      const result = convert(14);
      expect(result).toEqual({
        offset: 14,
        line: 2,
        column: 4,
      });
    });
  });

  describe("edge cases", () => {
    test("handles empty string", () => {
      const convert = createPositionConverter("");
      const result = convert(0);
      // For empty string, offset 0 should still be line 1, column 1
      expect(result.line).toBe(1);
      expect(result.column).toBe(1);
    });

    test("handles offset beyond text length (defaults to line 1, column 1)", () => {
      const convert = createPositionConverter("hi");
      const result = convert(100);
      // lines-and-columns returns null for invalid index
      // We should default to line 1, column 1
      expect(result.line).toBe(1);
      expect(result.column).toBe(1);
    });

    test("handles consecutive newlines", () => {
      const convert = createPositionConverter("line1\n\nline3");
      // offset 6 is the empty line (second \n)
      const result = convert(6);
      expect(result).toEqual({
        offset: 6,
        line: 2,
        column: 1,
      });
      // offset 7 is 'l' in line3
      const result2 = convert(7);
      expect(result2).toEqual({
        offset: 7,
        line: 3,
        column: 1,
      });
    });

    test("handles CRLF line endings", () => {
      const convert = createPositionConverter("hello\r\nworld");
      // offset 7 is 'w' at start of second line (after \r\n)
      const result = convert(7);
      expect(result).toEqual({
        offset: 7,
        line: 2,
        column: 1,
      });
    });
  });

  describe("caching behavior", () => {
    test("multiple calls with same offset return same result", () => {
      const convert = createPositionConverter("hello\nworld");
      const result1 = convert(6);
      const result2 = convert(6);
      expect(result1).toEqual(result2);
    });

    test("converter instance can be reused for multiple offsets", () => {
      const convert = createPositionConverter("line1\nline2\nline3");
      const results = [0, 6, 12].map((offset) => convert(offset));
      expect(results[0].line).toBe(1);
      expect(results[1].line).toBe(2);
      expect(results[2].line).toBe(3);
    });
  });
});
