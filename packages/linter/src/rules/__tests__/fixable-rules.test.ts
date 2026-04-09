import type { LintContext, LintIssue } from "../../core/types";

import { noDoubleSpacesRule } from "../no-double-spaces";
import { noEmDashRule } from "../no-em-dash";
import { noTrailingSpacesRule } from "../no-trailing-spaces";
import { describe, expect, it } from "bun:test";

function createContext(
  text: string,
  options?: Record<string, unknown>,
): LintContext {
  return {
    fullText: text,
    blockIndex: 0,
    allBlocks: [text],
    options,
  };
}

describe("no-double-spaces", () => {
  describe("detection", () => {
    it("detects double space at correct offset", () => {
      const text = "hello  world";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].ruleId).toBe("no-double-spaces");
      expect(issues[0].startOffset).toBe(5);
      expect(issues[0].endOffset).toBe(7);
    });

    it("detects triple space", () => {
      const text = "hello   world";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].startOffset).toBe(5);
      expect(issues[0].endOffset).toBe(8);
      expect(issues[0].message).toContain("3");
    });

    it("detects non-breaking spaces", () => {
      const text = "hello\u00A0\u00A0world"; // Two non-breaking spaces
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
    });

    it("detects mixed regular and non-breaking spaces", () => {
      const text = "hello \u00A0world"; // Regular + non-breaking
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
    });

    it("detects multiple double-space occurrences", () => {
      const text = "one  two  three";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(2);
    });

    it("does not flag single spaces", () => {
      const text = "hello world foo bar";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(0);
    });
  });

  describe("skip regions", () => {
    it("skips double spaces in fenced code blocks", () => {
      const text = "Normal text\n```\ncode  with  spaces\n```\nMore text";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("skips double spaces in inline code", () => {
      const text = "Use `foo  bar` command";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("detects double spaces outside code but not inside", () => {
      const text = "Normal  text `code  here` more  text";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      // Should find 2: "Normal  text" and "more  text" but NOT "code  here"
      expect(issues.length).toBe(2);
      expect(issues[0].startOffset).toBe(6); // After "Normal"
      expect(issues[1].startOffset).toBe(30); // After "more"
    });
  });

  describe("format", () => {
    it("has canFormat: true on rule", () => {
      expect(noDoubleSpacesRule.canFormat).toBe(true);
    });

    it("has canFormat: true on issues", () => {
      const text = "hello  world";
      const context = createContext(text);
      const issues = noDoubleSpacesRule.check(text, context);

      expect(issues[0].canFormat).toBe(true);
    });

    it("format function replaces double space with single", () => {
      const text = "hello  world";
      const issue: LintIssue = {
        ruleId: "no-double-spaces",
        ruleName: "No Double Spaces",
        message: "Found 2 consecutive spaces",
        severity: "error",
        startOffset: 5,
        endOffset: 7,
        canFormat: true,
      };

      const result = noDoubleSpacesRule.format?.(text, issue);
      expect(result).toBe("hello world");
    });

    it("format function handles triple space", () => {
      const text = "hello   world";
      const issue: LintIssue = {
        ruleId: "no-double-spaces",
        ruleName: "No Double Spaces",
        message: "Found 3 consecutive spaces",
        severity: "error",
        startOffset: 5,
        endOffset: 8,
        canFormat: true,
      };

      const result = noDoubleSpacesRule.format?.(text, issue);
      expect(result).toBe("hello world");
    });
  });
});

describe("no-trailing-spaces", () => {
  describe("detection", () => {
    it("detects trailing spaces before newline", () => {
      const text = "text with trailing   \nmore text";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].ruleId).toBe("no-trailing-spaces");
      expect(issues[0].startOffset).toBe(18); // After "text with trailing"
      expect(issues[0].endOffset).toBe(21); // Before \n
    });

    it("detects trailing tabs", () => {
      const text = "text\t\t\nmore";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
    });

    it("detects trailing non-breaking spaces", () => {
      const text = "text\u00A0\u00A0\nmore";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
    });

    it("detects trailing whitespace at document end", () => {
      const text = "text with trailing   ";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].startOffset).toBe(18);
      expect(issues[0].endOffset).toBe(21);
    });

    it("detects multiple lines with trailing spaces", () => {
      const text = "line one  \nline two   \nline three";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(2);
    });

    it("does not flag lines without trailing spaces", () => {
      const text = "clean line\nanother clean line\nend";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(0);
    });
  });

  describe("skip regions", () => {
    it("skips trailing spaces in fenced code blocks", () => {
      const text = "Normal\n```\ncode line   \n```\nMore";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues.length).toBe(0);
    });
  });

  describe("format", () => {
    it("has canFormat: true on rule", () => {
      expect(noTrailingSpacesRule.canFormat).toBe(true);
    });

    it("has canFormat: true on issues", () => {
      const text = "text   \n";
      const context = createContext(text);
      const issues = noTrailingSpacesRule.check(text, context);

      expect(issues[0].canFormat).toBe(true);
    });

    it("format function removes trailing spaces", () => {
      const text = "text   \nmore";
      const issue: LintIssue = {
        ruleId: "no-trailing-spaces",
        ruleName: "No Trailing Spaces",
        message: "Trailing whitespace detected",
        severity: "error",
        startOffset: 4,
        endOffset: 7,
        canFormat: true,
      };

      const result = noTrailingSpacesRule.format?.(text, issue);
      expect(result).toBe("text\nmore");
    });
  });
});

describe("no-em-dash", () => {
  describe("detection", () => {
    it("detects em-dash at correct offset", () => {
      const text = "word\u2014another"; // U+2014 is em-dash
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues.length).toBe(1);
      expect(issues[0].ruleId).toBe("no-em-dash");
      expect(issues[0].startOffset).toBe(4);
      expect(issues[0].endOffset).toBe(5);
    });

    it("detects multiple em-dashes", () => {
      const text = "one\u2014two\u2014three";
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues.length).toBe(2);
    });

    it("does not flag regular hyphens", () => {
      const text = "word-another self-contained";
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("does not flag en-dashes", () => {
      const text = "pages 1\u20132"; // U+2013 is en-dash
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues.length).toBe(0);
    });
  });

  describe("skip regions", () => {
    it("skips em-dash in fenced code blocks", () => {
      const text = "Normal\n```\ncode\u2014here\n```\nMore";
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("skips em-dash in inline code", () => {
      const text = "Use `--\u2014` flag";
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues.length).toBe(0);
    });

    it("detects em-dash outside code but not inside", () => {
      const text = "Normal\u2014text `code\u2014here` more\u2014text";
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      // Should find 2: "Normal-text" and "more-text" but NOT "code-here"
      expect(issues.length).toBe(2);
    });
  });

  describe("format", () => {
    it("has canFormat: true on rule", () => {
      expect(noEmDashRule.canFormat).toBe(true);
    });

    it("has canFormat: true on issues", () => {
      const text = "word\u2014another";
      const context = createContext(text);
      const issues = noEmDashRule.check(text, context);

      expect(issues[0].canFormat).toBe(true);
    });

    it("format function replaces em-dash with spaced hyphen", () => {
      const text = "word\u2014another";
      const issue: LintIssue = {
        ruleId: "no-em-dash",
        ruleName: "No Em Dashes",
        message: "Avoid using em dashes",
        severity: "warning",
        startOffset: 4,
        endOffset: 5,
        canFormat: true,
      };

      const result = noEmDashRule.format?.(text, issue);
      expect(result).toBe("word - another");
    });
  });
});
