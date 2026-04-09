import {
  findSkipRegions,
  isInSkipRegion,
  type SkipRegion,
} from "../skip-regions";
import { describe, expect, test } from "bun:test";

describe("findSkipRegions", () => {
  describe("fenced code blocks", () => {
    test("finds fenced code block with backticks", () => {
      const text = "Some text\n```js\nconst x = 1;\n```\nMore text";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "fenced-code",
          start: 10,
          end: 32, // "```js\nconst x = 1;\n```" is 22 chars, 10+22=32
        }),
      );
    });

    test("finds fenced code block with tildes", () => {
      const text = "Some text\n~~~\ncode here\n~~~\nMore text";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "fenced-code",
          start: 10,
          end: 27, // "~~~\ncode here\n~~~" is 17 chars, 10+17=27
        }),
      );
    });

    test("finds multiple fenced code blocks", () => {
      const text = "```\nfirst\n```\ntext\n```\nsecond\n```";
      const regions = findSkipRegions(text);
      const fencedRegions = regions.filter((r) => r.type === "fenced-code");
      expect(fencedRegions.length).toBe(2);
    });
  });

  describe("indented code blocks", () => {
    test("finds indented code block with 4 spaces", () => {
      const text = "Paragraph\n\n    code line\n\nMore text";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "indented-code",
        }),
      );
    });

    test("finds indented code block with tab", () => {
      const text = "Paragraph\n\n\tcode line\n\nMore text";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "indented-code",
        }),
      );
    });
  });

  describe("inline code", () => {
    test("finds inline code", () => {
      const text = "Use `console.log()` for debugging";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "inline-code",
          start: 4,
          end: 19,
        }),
      );
    });

    test("finds multiple inline code spans", () => {
      const text = "Use `foo` and `bar` together";
      const regions = findSkipRegions(text);
      const inlineRegions = regions.filter((r) => r.type === "inline-code");
      expect(inlineRegions.length).toBe(2);
    });

    test("does not match unclosed backtick", () => {
      const text = "Use `unclosed backtick";
      const regions = findSkipRegions(text);
      const inlineRegions = regions.filter((r) => r.type === "inline-code");
      expect(inlineRegions.length).toBe(0);
    });
  });

  describe("URLs in markdown links", () => {
    test("finds URL in markdown link", () => {
      const text = "Check [this link](https://example.com) out";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "url",
        }),
      );
    });

    test("finds multiple URLs", () => {
      const text = "[one](http://a.com) and [two](http://b.com)";
      const regions = findSkipRegions(text);
      const urlRegions = regions.filter((r) => r.type === "url");
      expect(urlRegions.length).toBe(2);
    });
  });

  describe("frontmatter", () => {
    test("finds frontmatter at document start", () => {
      const text = "---\ntitle: Hello\nauthor: Test\n---\n\nContent here";
      const regions = findSkipRegions(text);
      expect(regions).toContainEqual(
        expect.objectContaining({
          type: "frontmatter",
          start: 0,
        }),
      );
    });

    test("does not match --- that is not at document start", () => {
      const text = "Some text\n---\nnot frontmatter\n---";
      const regions = findSkipRegions(text);
      const frontmatterRegions = regions.filter(
        (r) => r.type === "frontmatter",
      );
      expect(frontmatterRegions.length).toBe(0);
    });
  });

  describe("sorting", () => {
    test("returns regions sorted by start position", () => {
      const text = "Text `code` more [link](url) end";
      const regions = findSkipRegions(text);
      for (let i = 1; i < regions.length; i++) {
        expect(regions[i].start).toBeGreaterThanOrEqual(regions[i - 1].start);
      }
    });
  });
});

describe("isInSkipRegion", () => {
  test("returns true for offset inside region", () => {
    const regions: SkipRegion[] = [{ start: 10, end: 20, type: "fenced-code" }];
    expect(isInSkipRegion(15, regions)).toBe(true);
  });

  test("returns false for offset outside regions", () => {
    const regions: SkipRegion[] = [{ start: 10, end: 20, type: "fenced-code" }];
    expect(isInSkipRegion(5, regions)).toBe(false);
    expect(isInSkipRegion(25, regions)).toBe(false);
  });

  test("returns true for offset at region start", () => {
    const regions: SkipRegion[] = [{ start: 10, end: 20, type: "fenced-code" }];
    expect(isInSkipRegion(10, regions)).toBe(true);
  });

  test("returns false for offset at region end (exclusive)", () => {
    const regions: SkipRegion[] = [{ start: 10, end: 20, type: "fenced-code" }];
    expect(isInSkipRegion(20, regions)).toBe(false);
  });

  test("returns false for empty regions array", () => {
    expect(isInSkipRegion(15, [])).toBe(false);
  });

  test("checks multiple regions", () => {
    const regions: SkipRegion[] = [
      { start: 5, end: 10, type: "inline-code" },
      { start: 20, end: 30, type: "fenced-code" },
    ];
    expect(isInSkipRegion(7, regions)).toBe(true);
    expect(isInSkipRegion(25, regions)).toBe(true);
    expect(isInSkipRegion(15, regions)).toBe(false);
  });
});
