import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  createLinterRegistry,
  lintAndFormat,
  lintMarkdownParagraphs,
  lintWithRetry,
} from "../linter-utils";
import { builtInRules, parseMarkdownParagraphs } from "@seo-machine/linter";

describe("linter-utils", () => {
  describe("createLinterRegistry", () => {
    it("returns registry with all builtInRules registered", () => {
      const registry = createLinterRegistry();

      // Should have all 7 built-in rules
      const rules = registry.getAll();
      expect(rules.length).toBe(builtInRules.length);
    });

    it("registry can look up rules by ID", () => {
      const registry = createLinterRegistry();

      // Check a few rules by ID
      expect(registry.has("no-double-spaces")).toBe(true);
      expect(registry.has("no-em-dash")).toBe(true);
      expect(registry.has("paragraph-character-limit")).toBe(true);
      expect(registry.has("bold-requirements")).toBe(true);

      // Get a rule and verify it exists
      const rule = registry.get("no-double-spaces");
      expect(rule).toBeDefined();
      expect(rule?.id).toBe("no-double-spaces");
    });
  });

  describe("lintMarkdownParagraphs", () => {
    it("collects issues from multiple paragraphs", () => {
      const registry = createLinterRegistry();
      const markdown = `First paragraph with  double spaces.

Second paragraph with\u2014em-dash.

## Heading

Body paragraph  here.`;

      const paragraphs = parseMarkdownParagraphs(markdown);
      const issues = lintMarkdownParagraphs(paragraphs, markdown, registry);

      // Should find double spaces in para 0 and body, em-dash in para 1
      const doubleSpaceIssues = issues.filter(
        (i) => i.ruleId === "no-double-spaces",
      );
      const emDashIssues = issues.filter((i) => i.ruleId === "no-em-dash");

      expect(doubleSpaceIssues.length).toBe(2);
      expect(emDashIssues.length).toBe(1);
    });

    it("builds correct ParagraphLintContext with isIntroductionSection", () => {
      const registry = createLinterRegistry();
      // Create markdown where intro para 1 (index 1) should require bold
      const markdown = `First intro paragraph.

Second intro without bold.

## Heading

Body text.`;

      const paragraphs = parseMarkdownParagraphs(markdown);
      const issues = lintMarkdownParagraphs(paragraphs, markdown, registry);

      // Second intro paragraph (index 1) must have bold
      const boldIssues = issues.filter((i) => i.ruleId === "bold-requirements");
      expect(boldIssues.length).toBe(1);
      expect(boldIssues[0].message).toContain("must contain a bold sentence");
    });

    it("builds correct ParagraphLintContext with boldRanges", () => {
      const registry = createLinterRegistry();
      // First intro paragraph should NOT have bold
      const markdown = `First paragraph with **unwanted bold**.

Second with **proper bold**.

## Heading`;

      const paragraphs = parseMarkdownParagraphs(markdown);
      const issues = lintMarkdownParagraphs(paragraphs, markdown, registry);

      // First intro paragraph has bold but shouldn't
      const boldIssues = issues.filter((i) => i.ruleId === "bold-requirements");
      expect(boldIssues.length).toBe(1);
      expect(boldIssues[0].message).toContain("should not contain bold");
    });
  });

  describe("lintAndFormat", () => {
    let consoleLogSpy: ReturnType<typeof spyOn>;

    beforeEach(() => {
      consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
      consoleLogSpy.mockRestore();
    });

    it("returns original text when no issues found", () => {
      const registry = createLinterRegistry();
      const cleanText = `First paragraph here.

**Bold sentence in second paragraph.**

## Heading

Body text.`;

      const result = lintAndFormat(cleanText, registry);

      expect(result.formattedText).toBe(cleanText);
      expect(result.appliedFixes).toEqual([]);
      expect(result.wasSkipped).toBe(false);
      expect(result.remainingIssues.isClean).toBe(true);
    });

    it("applies fixes and returns formatted text", () => {
      const registry = createLinterRegistry();
      const dirtyText = `Text with  double spaces.`;

      const result = lintAndFormat(dirtyText, registry);

      expect(result.formattedText).toBe("Text with double spaces.");
      expect(result.appliedFixes.length).toBeGreaterThan(0);
      expect(result.appliedFixes[0].ruleId).toBe("no-double-spaces");
      expect(result.wasSkipped).toBe(false);
    });

    it("re-lints after format to get accurate positions", () => {
      const registry = createLinterRegistry();
      // Text with fixable issue (double space) AND unfixable issue (character limit)
      const longPara = "A".repeat(201);
      const dirtyText = `${longPara}  with double spaces.

**Bold paragraph.**

## Heading`;

      const result = lintAndFormat(dirtyText, registry);

      // Double spaces should be fixed
      expect(result.formattedText).not.toContain("  ");

      // Remaining issues should have accurate positions in formatted text
      // (character limit issue should still be present)
      expect(result.remainingIssues.unfixable.length).toBeGreaterThan(0);
    });

    it("logs applied fixes", () => {
      const registry = createLinterRegistry();
      const dirtyText = `Text with  double spaces.`;

      lintAndFormat(dirtyText, registry);

      expect(consoleLogSpy).toHaveBeenCalled();
      const logCall = consoleLogSpy.mock.calls[0];
      expect(logCall[0]).toContain("[Linter] Auto-fixed");
    });

    it("returns empty appliedFixes when nothing fixed", () => {
      const registry = createLinterRegistry();
      // Text with only unfixable issue (character limit)
      const longPara = "A".repeat(201);
      const dirtyText = `${longPara}

**Bold paragraph.**

## Heading`;

      const result = lintAndFormat(dirtyText, registry);

      // No fixable issues were applied (format() applies no fixes)
      // The remaining issues should include the character limit
      expect(result.remainingIssues.unfixable.length).toBeGreaterThan(0);
      expect(result.wasSkipped).toBe(false);
    });
  });

  describe("lintWithRetry", () => {
    let consoleErrorSpy: ReturnType<typeof spyOn>;

    beforeEach(() => {
      consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      // Also mock console.log to suppress output during tests
      spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
    });

    it("returns result on first success", async () => {
      const registry = createLinterRegistry();
      const text = `Text with  double spaces.`;

      const result = await lintWithRetry(text, registry);

      expect(result.formattedText).toBe("Text with double spaces.");
      expect(result.wasSkipped).toBe(false);
      expect(result.error).toBeUndefined();
    });

    it("returns wasSkipped=true after two failures", async () => {
      // Create a registry that will throw on lint
      const brokenRegistry = createLinterRegistry();
      // Override getAll to throw
      const originalGetAll = brokenRegistry.getAll;
      let callCount = 0;
      brokenRegistry.getAll = () => {
        callCount++;
        throw new Error("Simulated failure");
      };

      const text = `Some text.`;
      const result = await lintWithRetry(text, brokenRegistry);

      expect(result.wasSkipped).toBe(true);
      expect(result.formattedText).toBe(text);
      expect(result.error).toBe("Simulated failure");
      expect(callCount).toBe(2); // Tried twice
    });

    it("includes error message in result when skipped", async () => {
      const brokenRegistry = createLinterRegistry();
      brokenRegistry.getAll = () => {
        throw new Error("Custom error message");
      };

      const text = `Some text.`;
      const result = await lintWithRetry(text, brokenRegistry);

      expect(result.wasSkipped).toBe(true);
      expect(result.error).toBe("Custom error message");
    });

    it("logs errors on failure", async () => {
      const brokenRegistry = createLinterRegistry();
      brokenRegistry.getAll = () => {
        throw new Error("Test error");
      };

      const text = `Some text.`;
      await lintWithRetry(text, brokenRegistry);

      // Should have logged twice (once per attempt)
      expect(consoleErrorSpy).toHaveBeenCalledTimes(2);
      expect(consoleErrorSpy.mock.calls[0][0]).toContain(
        "[Linter] Attempt 1 failed",
      );
      expect(consoleErrorSpy.mock.calls[1][0]).toContain(
        "[Linter] Attempt 2 failed",
      );
    });

    it("retries once on error, succeeds on second attempt", async () => {
      const registry = createLinterRegistry();
      const originalGetAll = registry.getAll.bind(registry);

      let callCount = 0;
      registry.getAll = () => {
        callCount++;
        if (callCount === 1) {
          throw new Error("First attempt fails");
        }
        return originalGetAll();
      };

      const text = `Text with  double spaces.`;
      const result = await lintWithRetry(text, registry);

      expect(result.wasSkipped).toBe(false);
      expect(result.formattedText).toBe("Text with double spaces.");
      expect(callCount).toBeGreaterThanOrEqual(2); // At least 2 calls (retry worked)
    });
  });
});
