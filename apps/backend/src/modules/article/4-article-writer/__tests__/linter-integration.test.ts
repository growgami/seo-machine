/**
 * Integration tests for the linter pipeline.
 *
 * These tests verify the full lint-format-lint workflow works end-to-end
 * with real markdown content and real linter rules.
 *
 * Per decision [04-03]: Use real built-in rules rather than mocks.
 */

import { describe, expect, it } from "bun:test";
import {
  createLinterRegistry,
  lintAndFormat,
  lintWithRetry,
} from "../linter-utils";

describe("linter integration", () => {
  describe("lint -> format -> lint flow", () => {
    it("fixes double spaces and removes them from final issues", () => {
      // Input with fixable issue (double space)
      const input = "This is  a test paragraph with  double spaces.";
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      // Verify double spaces were fixed
      expect(result.formattedText).not.toContain("  ");
      expect(
        result.appliedFixes.some((f) => f.ruleId === "no-double-spaces"),
      ).toBe(true);

      // Verify no double-space issues remain
      const doubleSpaceIssues = result.remainingIssues.fixable.filter(
        (i) => i.ruleId === "no-double-spaces",
      );
      expect(doubleSpaceIssues.length).toBe(0);
    });

    it("preserves unfixable issues with accurate positions after format", () => {
      // Input with both fixable (double space) and unfixable (banned keyword)
      // "revolutionary" is in DEFAULT_BANNED_KEYWORDS
      const input = "This is  revolutionary technology.";
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      // Double space fixed
      expect(result.formattedText).toBe("This is revolutionary technology.");

      // Banned keyword issue should remain
      const bannedIssues = result.remainingIssues.unfixable.filter(
        (i) => i.ruleId === "no-banned-keywords",
      );
      expect(bannedIssues.length).toBe(1);
      expect(bannedIssues[0].context.matched).toBe("revolutionary");
    });

    it("returns clean result when no issues found", () => {
      const input = "This is a clean paragraph.";
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      expect(result.formattedText).toBe(input);
      expect(result.appliedFixes.length).toBe(0);
      expect(result.remainingIssues.isClean).toBe(true);
      expect(result.wasSkipped).toBe(false);
    });

    it("handles markdown with introduction paragraphs", () => {
      // Create markdown that will trigger intro paragraph rules
      const longIntro = "A".repeat(250); // Exceeds 200 char limit for intro P1 (index 0)
      const input = `${longIntro}

This is paragraph two.

## First Heading

Body content here.`;
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      // Should find character limit issue (unfixable)
      const charLimitIssues = result.remainingIssues.unfixable.filter(
        (i) => i.ruleId === "paragraph-character-limit",
      );
      expect(charLimitIssues.length).toBeGreaterThan(0);
    });

    it("fixes em-dashes to spaced hyphens", () => {
      const input = "This—is an em-dash.";
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      // Per decision [02-01]: no-em-dash replaces with spaced hyphen ' - '
      expect(result.formattedText).toBe("This - is an em-dash.");
      expect(result.appliedFixes.some((f) => f.ruleId === "no-em-dash")).toBe(
        true,
      );
    });
  });

  describe("lintWithRetry error handling", () => {
    it("returns wasSkipped=false for valid input", async () => {
      const input = "Valid paragraph.";
      const registry = createLinterRegistry();

      const result = await lintWithRetry(input, registry);

      expect(result.wasSkipped).toBe(false);
      expect(result.error).toBeUndefined();
    });
  });

  describe("FormattedLintResult structure", () => {
    it("provides accurate line and column positions", () => {
      const input = `Line one.

Line three with  double space.`;
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      // Should have applied fix for double space
      expect(result.appliedFixes.length).toBeGreaterThan(0);

      // After fix, verify the remaining issues (if any) have valid positions
      for (const issue of result.remainingIssues.unfixable) {
        expect(issue.position.start.line).toBeGreaterThanOrEqual(1);
        expect(issue.position.start.column).toBeGreaterThanOrEqual(1);
      }
    });

    it("includes context with before/matched/after text", () => {
      const input = "Text with revolutionary word here.";
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      // Find the banned keyword issue
      const bannedIssue = result.remainingIssues.unfixable.find(
        (i) => i.ruleId === "no-banned-keywords",
      );

      expect(bannedIssue).toBeDefined();
      if (bannedIssue) {
        expect(bannedIssue.context.matched).toBe("revolutionary");
        expect(bannedIssue.context.before).toBeDefined();
        expect(bannedIssue.context.after).toBeDefined();
      }
    });

    it("summary counts match actual issues", () => {
      const input = "This  has  issues and revolutionary words.";
      const registry = createLinterRegistry();

      const result = lintAndFormat(input, registry);

      const { summary } = result.remainingIssues;

      // After format, fixable should be 0 (all fixed)
      expect(summary.fixableCount).toBe(result.remainingIssues.fixable.length);
      expect(summary.unfixableCount).toBe(
        result.remainingIssues.unfixable.length,
      );
      expect(summary.total).toBe(summary.fixableCount + summary.unfixableCount);
    });
  });
});
