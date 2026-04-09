import { describe, expect, it, spyOn, beforeEach, afterEach } from "bun:test";
import { verify, MAX_ITERATIONS } from "../verification";

describe("verification", () => {
  let consoleLogSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    // Suppress console.log during tests (format() logs applied fixes)
    consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
  });

  describe("MAX_ITERATIONS", () => {
    it("is exported and equals 20", () => {
      expect(MAX_ITERATIONS).toBe(20);
    });
  });

  describe("verify", () => {
    it("returns zero delta for clean text", () => {
      const cleanText = "Hello world.";

      const result = verify(cleanText);

      expect(result.issuesBefore).toBe(0);
      expect(result.issuesAfter).toBe(0);
      expect(result.issueDelta).toBe(0);
      expect(result.text).toBe(cleanText);
      expect(result.lintResult.isClean).toBe(true);
    });

    it("detects improvement when fixable issues are auto-fixed", () => {
      // Double spaces are fixable by the no-double-spaces rule
      const dirtyText = "Hello  world.";

      const result = verify(dirtyText);

      // Should have issues before (double space)
      expect(result.issuesBefore).toBeGreaterThan(0);
      // After formatting, the double space is fixed
      expect(result.issuesAfter).toBeLessThan(result.issuesBefore);
      // Delta is negative (improvement)
      expect(result.issueDelta).toBeLessThan(0);
      // Text should be fixed
      expect(result.text).toBe("Hello world.");
    });

    it("returns unfixable issues in lintResult", () => {
      // Character limit violations are unfixable
      // Paragraph must exceed 200 characters to trigger
      const longParagraph = "A".repeat(201);
      const textWithUnfixable = `${longParagraph}

**Bold text.**

## Heading`;

      const result = verify(textWithUnfixable);

      // Should have unfixable issues (character limit)
      expect(result.lintResult.unfixable.length).toBeGreaterThan(0);
      // Check that the unfixable issue is the character limit rule
      const charLimitIssue = result.lintResult.unfixable.find(
        (i) => i.ruleId === "paragraph-character-limit",
      );
      expect(charLimitIssue).toBeDefined();
    });

    it("hitLimit is false when under MAX_ITERATIONS", () => {
      const text = "Hello world.";

      // iteration 5 means next would be 6, which is under 20
      const result = verify(text, 5);

      expect(result.hitLimit).toBe(false);
    });

    it("hitLimit is true when at MAX_ITERATIONS - 1", () => {
      const text = "Hello world.";

      // iteration 19 means next would be 20, which hits the limit
      const result = verify(text, 19);

      expect(result.hitLimit).toBe(true);
    });

    it("hitLimit is false at iteration 0 by default", () => {
      const text = "Hello world.";

      const result = verify(text);

      // iteration 0 (default) means next would be 1, well under 20
      expect(result.hitLimit).toBe(false);
    });

    it("hitLimit is true at iteration 9 (last allowed iteration)", () => {
      const text = "Hello world.";

      const result = verify(text, MAX_ITERATIONS - 1);

      expect(result.hitLimit).toBe(true);
    });

    it("preserves formatted text in result", () => {
      // Text with em-dash (fixable) and double space (fixable)
      const dirtyText = "Hello\u2014world  here.";

      const result = verify(dirtyText);

      // Both should be fixed: em-dash -> regular dash, double space -> single
      expect(result.text).not.toContain("\u2014");
      expect(result.text).not.toContain("  ");
    });

    it("includes lintResult with summary statistics", () => {
      const text = "Hello world.";

      const result = verify(text);

      // lintResult should have summary structure
      expect(result.lintResult.summary).toBeDefined();
      expect(typeof result.lintResult.summary.total).toBe("number");
      expect(typeof result.lintResult.summary.fixableCount).toBe("number");
      expect(typeof result.lintResult.summary.unfixableCount).toBe("number");
    });
  });
});
