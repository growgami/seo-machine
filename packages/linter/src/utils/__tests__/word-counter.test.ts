import { countWords } from "../word-counter";
import { describe, expect, it } from "bun:test";

describe("countWords", () => {
  describe("empty/whitespace input", () => {
    it("returns zeros for empty string", () => {
      const result = countWords("");
      expect(result).toEqual({
        words: 0,
        characters: 0,
        charactersNoSpaces: 0,
      });
    });

    it("returns zeros for whitespace-only string", () => {
      const result = countWords("   ");
      expect(result).toEqual({
        words: 0,
        characters: 0,
        charactersNoSpaces: 0,
      });
    });

    it("returns zeros for newlines and tabs only", () => {
      const result = countWords("\n\t\n  \t");
      expect(result).toEqual({
        words: 0,
        characters: 0,
        charactersNoSpaces: 0,
      });
    });
  });

  describe("plain text", () => {
    it("counts single word", () => {
      const result = countWords("hello");
      expect(result).toEqual({
        words: 1,
        characters: 5,
        charactersNoSpaces: 5,
      });
    });

    it("counts two words", () => {
      const result = countWords("hello world");
      expect(result).toEqual({
        words: 2,
        characters: 11,
        charactersNoSpaces: 10,
      });
    });

    it("handles multiple spaces between words", () => {
      const result = countWords("hello    world");
      // Plain text preserves multiple spaces
      expect(result.words).toBe(2);
      expect(result.characters).toBe(14);
      expect(result.charactersNoSpaces).toBe(10);
    });
  });

  describe("markdown stripping - bold", () => {
    it("strips bold markers (**)", () => {
      const result = countWords("**bold** text");
      // Should strip ** markers: "bold text"
      expect(result).toEqual({
        words: 2,
        characters: 9,
        charactersNoSpaces: 8,
      });
    });

    it("strips bold markers (__)", () => {
      const result = countWords("__bold__ text");
      expect(result).toEqual({
        words: 2,
        characters: 9,
        charactersNoSpaces: 8,
      });
    });
  });

  describe("markdown stripping - italic", () => {
    it("strips italic markers (*)", () => {
      const result = countWords("*italic* text");
      expect(result).toEqual({
        words: 2,
        characters: 11,
        charactersNoSpaces: 10,
      });
    });

    it("strips italic markers (_)", () => {
      const result = countWords("_italic_ text");
      expect(result).toEqual({
        words: 2,
        characters: 11,
        charactersNoSpaces: 10,
      });
    });
  });

  describe("markdown stripping - links", () => {
    it("strips link syntax, keeps link text only", () => {
      const result = countWords("[link](url)");
      // Should strip brackets and URL: "link"
      expect(result).toEqual({
        words: 1,
        characters: 4,
        charactersNoSpaces: 4,
      });
    });

    it("handles link with longer text and URL", () => {
      const result = countWords("[click here](https://example.com)");
      // Should be: "click here"
      expect(result).toEqual({
        words: 2,
        characters: 10,
        charactersNoSpaces: 9,
      });
    });
  });

  describe("markdown stripping - headers", () => {
    it("strips header markers", () => {
      const result = countWords("# Header\n\nParagraph");
      // Should strip # and separate blocks: "Header\nParagraph"
      expect(result.words).toBe(2);
      // "Header\nParagraph" = 16 characters (6 + 1 newline + 9)
      expect(result.characters).toBe(16);
      // Without whitespace: "HeaderParagraph" = 15
      expect(result.charactersNoSpaces).toBe(15);
    });

    it("strips multiple header levels", () => {
      const result = countWords("## Level Two");
      expect(result).toEqual({
        words: 2,
        characters: 9,
        charactersNoSpaces: 8,
      });
    });
  });

  describe("markdown stripping - code", () => {
    it("strips inline code backticks", () => {
      const result = countWords("Text with `code`");
      // Should strip backticks: "Text with code"
      expect(result).toEqual({
        words: 3,
        characters: 14,
        charactersNoSpaces: 12,
      });
    });

    it("handles code blocks", () => {
      const result = countWords("```\nconst x = 1;\n```");
      // mdast-util-to-string extracts code content: "const x = 1;"
      // Words: const, x, =, 1; (= is a word since split on whitespace)
      expect(result.words).toBe(4);
    });
  });

  describe("complex markdown", () => {
    it("handles mixed formatting", () => {
      const result = countWords("**Bold** and *italic* [link](url)");
      // Should be: "Bold and italic link"
      expect(result.words).toBe(4);
    });

    it("handles nested formatting", () => {
      const result = countWords("**[bold link](url)**");
      // Should be: "bold link"
      expect(result.words).toBe(2);
    });

    it("handles real-world paragraph", () => {
      const markdown =
        "**Bitcoin** reached a new high of [10,000 USD](https://example.com). Analysts *expect* further growth.";
      // Plain text: "Bitcoin reached a new high of 10,000 USD. Analysts expect further growth."
      const result = countWords(markdown);
      expect(result.words).toBe(12);
    });
  });

  describe("edge cases", () => {
    it("handles multiple paragraphs", () => {
      const result = countWords("First paragraph.\n\nSecond paragraph.");
      expect(result.words).toBe(4);
    });

    it("handles lists", () => {
      const result = countWords("- Item one\n- Item two");
      expect(result.words).toBe(4);
    });

    it("handles blockquotes", () => {
      const result = countWords("> Quoted text here");
      expect(result.words).toBe(3);
    });
  });
});
