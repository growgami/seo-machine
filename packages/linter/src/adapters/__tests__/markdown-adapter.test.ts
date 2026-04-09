import { parseMarkdownParagraphs } from "../markdown-adapter";
import { describe, expect, test } from "bun:test";

describe("parseMarkdownParagraphs", () => {
  describe("basic paragraph parsing", () => {
    test("parses single paragraph", () => {
      const markdown = "This is a paragraph.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(1);
      expect(result[0].text).toBe("This is a paragraph.");
      expect(result[0].paragraphIndex).toBe(0);
    });

    test("parses multiple paragraphs", () => {
      const markdown =
        "First paragraph.\n\nSecond paragraph.\n\nThird paragraph.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(3);
      expect(result[0].text).toBe("First paragraph.");
      expect(result[0].paragraphIndex).toBe(0);
      expect(result[1].text).toBe("Second paragraph.");
      expect(result[1].paragraphIndex).toBe(1);
      expect(result[2].text).toBe("Third paragraph.");
      expect(result[2].paragraphIndex).toBe(2);
    });

    test("returns empty array for empty document", () => {
      expect(parseMarkdownParagraphs("")).toHaveLength(0);
      expect(parseMarkdownParagraphs("   ")).toHaveLength(0);
    });

    test("code blocks are NOT paragraphs", () => {
      const markdown =
        "Paragraph one.\n\n```js\ncode block\n```\n\nParagraph two.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(2);
      expect(result[0].text).toBe("Paragraph one.");
      expect(result[1].text).toBe("Paragraph two.");
    });
  });

  describe("bold detection", () => {
    test("detects bold text with correct positions in plain text", () => {
      const markdown = "Hello **world** there";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(1);
      expect(result[0].text).toBe("Hello world there");
      expect(result[0].boldRanges).toHaveLength(1);
      // "world" starts at index 6 in "Hello world there"
      expect(result[0].boldRanges[0]).toEqual({ start: 6, end: 11 });
    });

    test("detects multiple bold regions in same paragraph", () => {
      const markdown = "The **quick** brown **fox** jumps";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(1);
      expect(result[0].text).toBe("The quick brown fox jumps");
      expect(result[0].boldRanges).toHaveLength(2);
      // "quick" at index 4-9
      expect(result[0].boldRanges[0]).toEqual({ start: 4, end: 9 });
      // "fox" at index 16-19
      expect(result[0].boldRanges[1]).toEqual({ start: 16, end: 19 });
    });

    test("handles bold at start of paragraph", () => {
      const markdown = "**Bold** at start";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("Bold at start");
      expect(result[0].boldRanges[0]).toEqual({ start: 0, end: 4 });
    });

    test("handles bold at end of paragraph", () => {
      const markdown = "End is **bold**";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("End is bold");
      expect(result[0].boldRanges[0]).toEqual({ start: 7, end: 11 });
    });

    test("paragraph with no bold has empty boldRanges", () => {
      const markdown = "No formatting here.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].boldRanges).toEqual([]);
    });

    test("handles nested content in bold", () => {
      const markdown = "**bold with [link](url)**";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("bold with link");
      expect(result[0].boldRanges).toHaveLength(1);
      // Entire "bold with link" is bold
      expect(result[0].boldRanges[0]).toEqual({ start: 0, end: 14 });
    });

    test("handles bold with nested emphasis", () => {
      const markdown = "**bold *and italic***";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("bold and italic");
      expect(result[0].boldRanges[0]).toEqual({ start: 0, end: 15 });
    });
  });

  describe("introduction section detection", () => {
    test("paragraphs before first heading are intro", () => {
      const markdown = "Intro para.\n\n## Heading\n\nBody para.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(2);
      expect(result[0].isIntroductionSection).toBe(true);
      expect(result[0].introductionParagraphIndex).toBe(0);
      expect(result[1].isIntroductionSection).toBe(false);
      expect(result[1].introductionParagraphIndex).toBe(-1);
    });

    test("document without headings - all paragraphs are intro", () => {
      const markdown =
        "First paragraph.\n\nSecond paragraph.\n\nThird paragraph.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(3);
      result.forEach((p, i) => {
        expect(p.isIntroductionSection).toBe(true);
        expect(p.introductionParagraphIndex).toBe(i);
      });
    });

    test("document starting with H1 title - paragraphs after H1 are intro until H2+", () => {
      const markdown =
        "# Title\n\nFirst intro paragraph.\n\nSecond intro paragraph.\n\n## Section\n\nBody paragraph.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(3);
      // Paragraphs after H1 title but before H2 are introduction
      expect(result[0].isIntroductionSection).toBe(true);
      expect(result[0].introductionParagraphIndex).toBe(0);
      expect(result[1].isIntroductionSection).toBe(true);
      expect(result[1].introductionParagraphIndex).toBe(1);
      // Paragraph after H2 is body
      expect(result[2].isIntroductionSection).toBe(false);
      expect(result[2].introductionParagraphIndex).toBe(-1);
    });

    test("document starting with H2 - zero intro paragraphs", () => {
      const markdown =
        "## Section Title\n\nFirst body paragraph.\n\nSecond body paragraph.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(2);
      result.forEach((p) => {
        expect(p.isIntroductionSection).toBe(false);
        expect(p.introductionParagraphIndex).toBe(-1);
      });
    });

    test("multiple intro paragraphs have correct indices", () => {
      const markdown =
        "First intro.\n\nSecond intro.\n\nThird intro.\n\n## Heading\n\nBody.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(4);
      expect(result[0].introductionParagraphIndex).toBe(0);
      expect(result[1].introductionParagraphIndex).toBe(1);
      expect(result[2].introductionParagraphIndex).toBe(2);
      expect(result[3].introductionParagraphIndex).toBe(-1);
    });

    test("handles h2 as first heading", () => {
      const markdown = "Intro.\n\n## Section\n\nBody.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].isIntroductionSection).toBe(true);
      expect(result[1].isIntroductionSection).toBe(false);
    });

    test("handles h3 as first heading", () => {
      const markdown = "Intro.\n\n### Section\n\nBody.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].isIntroductionSection).toBe(true);
      expect(result[1].isIntroductionSection).toBe(false);
    });
  });

  describe("position offsets", () => {
    test("single paragraph has correct offsets", () => {
      const markdown = "Hello world";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].position.startOffset).toBe(0);
      expect(result[0].position.endOffset).toBe(11);
    });

    test("multiple paragraphs have correct offsets", () => {
      const markdown = "First.\n\nSecond.\n\nThird.";
      const result = parseMarkdownParagraphs(markdown);

      // "First." is at 0-6
      expect(result[0].position.startOffset).toBe(0);
      expect(result[0].position.endOffset).toBe(6);

      // "Second." is at 8-15 (after "\n\n")
      expect(result[1].position.startOffset).toBe(8);
      expect(result[1].position.endOffset).toBe(15);

      // "Third." is at 17-23
      expect(result[2].position.startOffset).toBe(17);
      expect(result[2].position.endOffset).toBe(23);
    });

    test("paragraph after heading has correct offset", () => {
      const markdown = "# Title\n\nBody paragraph.";
      const result = parseMarkdownParagraphs(markdown);

      // "# Title\n\n" is 9 characters, body starts at 9
      expect(result[0].position.startOffset).toBe(9);
      expect(result[0].position.endOffset).toBe(24);
    });

    test("paragraph with bold has correct document offset", () => {
      const markdown = "Hello **world** there";
      const result = parseMarkdownParagraphs(markdown);

      // Full markdown length including ** markers
      expect(result[0].position.startOffset).toBe(0);
      expect(result[0].position.endOffset).toBe(21);
    });
  });

  describe("edge cases", () => {
    test("handles inline code", () => {
      const markdown = "Use `console.log` for debugging.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("Use console.log for debugging.");
    });

    test("handles links", () => {
      const markdown = "Check [this link](https://example.com) out.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("Check this link out.");
    });

    test("handles emphasis (italic)", () => {
      const markdown = "This is *italic* text.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result[0].text).toBe("This is italic text.");
      // Emphasis is not bold, so no bold ranges
      expect(result[0].boldRanges).toEqual([]);
    });

    test("handles lists - ignores them (not paragraphs)", () => {
      const markdown = "Intro.\n\n- Item 1\n- Item 2\n\nConclusion.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(2);
      expect(result[0].text).toBe("Intro.");
      expect(result[1].text).toBe("Conclusion.");
    });

    test("handles blockquotes - ignores them (not paragraphs)", () => {
      const markdown = "Before.\n\n> Quote text\n\nAfter.";
      const result = parseMarkdownParagraphs(markdown);

      expect(result).toHaveLength(2);
      expect(result[0].text).toBe("Before.");
      expect(result[1].text).toBe("After.");
    });
  });
});
