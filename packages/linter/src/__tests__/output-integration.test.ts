/**
 * Integration tests for the LLM-optimized output pipeline.
 * Tests the full workflow: lint -> format -> formatLintResult
 */

import { lintText } from "../core/engine";
import { format } from "../core/format";
import { formatLintResult } from "../core/output";
import { createRuleRegistry, type RuleRegistry } from "../core/registry";
import { builtInRules } from "../rules";
import { beforeEach, describe, expect, it } from "bun:test";

describe("output integration", () => {
  let registry: RuleRegistry;

  beforeEach(() => {
    registry = createRuleRegistry();
    for (const rule of builtInRules) {
      registry.register(rule);
    }
  });

  describe("formats lint results for simple markdown", () => {
    it("formats double-space and em-dash issues with context and position", () => {
      const input = "Hello  world \u2014 test";
      // Has: double-space (offset 5-7), em-dash (offset 13)

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      // Lint to find issues
      const issues = lintText(input, context, { registry });

      // Format the issues for LLM consumption
      const result = formatLintResult(issues, input);

      // Should have fixable issues
      expect(result.fixable.length).toBe(2);
      expect(result.isClean).toBe(false);

      // Each issue should have context
      for (const issue of result.fixable) {
        expect(issue.context.before).toBeDefined();
        expect(issue.context.matched).toBeDefined();
        expect(issue.context.after).toBeDefined();
      }

      // Each issue should have position with line/column
      for (const issue of result.fixable) {
        expect(issue.position.start.line).toBeGreaterThanOrEqual(1);
        expect(issue.position.start.column).toBeGreaterThanOrEqual(1);
        expect(issue.position.end.line).toBeGreaterThanOrEqual(1);
        expect(issue.position.end.column).toBeGreaterThanOrEqual(1);
      }

      // Summary should reflect correct counts
      expect(result.summary.fixableCount).toBe(2);
      expect(result.summary.total).toBeGreaterThanOrEqual(2);
    });
  });

  describe("handles mixed fixable and unfixable issues", () => {
    it("partitions issues correctly", () => {
      // Create a long paragraph that exceeds the limit (300 chars default)
      const longParagraph = "This is a sentence with  double spaces. ".repeat(
        10,
      );
      // Has: double-spaces (fixable) and paragraph too long (unfixable)

      const context = {
        fullText: longParagraph,
        blockIndex: 0,
        allBlocks: [longParagraph],
      };

      // Lint with both rules
      const issues = lintText(longParagraph, context, { registry });

      // Format for LLM
      const result = formatLintResult(issues, longParagraph);

      // Should have both fixable and unfixable issues
      const doubleSpaceIssues = result.fixable.filter(
        (i) => i.ruleId === "no-double-spaces",
      );
      expect(doubleSpaceIssues.length).toBeGreaterThan(0);

      // Paragraph limit issues should be unfixable
      const paragraphIssues = result.unfixable.filter(
        (i) => i.ruleId === "paragraph-character-limit",
      );
      expect(paragraphIssues.length).toBeGreaterThan(0);

      // Issues should be sorted by position within each group
      for (let i = 1; i < result.fixable.length; i++) {
        expect(result.fixable[i].position.start.offset).toBeGreaterThanOrEqual(
          result.fixable[i - 1].position.start.offset,
        );
      }
      for (let i = 1; i < result.unfixable.length; i++) {
        expect(
          result.unfixable[i].position.start.offset,
        ).toBeGreaterThanOrEqual(result.unfixable[i - 1].position.start.offset);
      }
    });
  });

  describe("returns clean result for valid markdown", () => {
    it("reports isClean true when no issues found", () => {
      const input = "Hello world.";

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      const issues = lintText(input, context, { registry });

      // Filter to only fixable rules for this test (no-double-spaces, etc.)
      const fixableRuleIssues = issues.filter((i) => i.canFormat === true);

      const result = formatLintResult(fixableRuleIssues, input);

      // Should be clean
      expect(result.isClean).toBe(true);
      expect(result.fixable.length).toBe(0);
      expect(result.summary.total).toBe(0);
    });
  });

  describe("full pipeline: lint -> format -> lint -> formatLintResult", () => {
    it("shows clean result after formatting fixes issues", () => {
      const input = "Hello  world \u2014 test";

      // Step 1: Initial lint
      const context1 = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };
      const initialIssues = lintText(input, context1, { registry });
      const initialResult = formatLintResult(initialIssues, input);

      // Should have fixable issues initially
      expect(initialResult.fixable.length).toBeGreaterThan(0);
      expect(initialResult.isClean).toBe(false);

      // Step 2: Format (apply fixes)
      const formatted = format(input, { registry });

      // Step 3: Lint formatted text
      const context2 = {
        fullText: formatted.text,
        blockIndex: 0,
        allBlocks: [formatted.text],
      };
      const finalIssues = lintText(formatted.text, context2, { registry });

      // Step 4: Format result for LLM
      const finalResult = formatLintResult(finalIssues, formatted.text);

      // Should have no fixable issues after format
      expect(finalResult.fixable.length).toBe(0);

      // The formatted text should be clean
      expect(formatted.text).toBe("Hello world - test");
    });
  });

  describe("position accuracy", () => {
    it("correctly calculates line and column for multiline text", () => {
      const input = "Line one\nLine  two\nLine three";
      // Double-space is on line 2, after "Line " (column 6-7)

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      const issues = lintText(input, context, { registry });
      const result = formatLintResult(issues, input);

      // Find the double-space issue
      const doubleSpaceIssue = result.fixable.find(
        (i) => i.ruleId === "no-double-spaces",
      );
      expect(doubleSpaceIssue).toBeDefined();

      // Should be on line 2
      expect(doubleSpaceIssue?.position.start.line).toBe(2);
      // Column should be 5 (after "Line")
      expect(doubleSpaceIssue?.position.start.column).toBe(5);
    });
  });

  describe("context extraction", () => {
    it("extracts meaningful context around issues", () => {
      const input = "The quick brown  fox jumps over the lazy dog";
      // Double-space is between "brown" and "fox"

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      const issues = lintText(input, context, { registry });
      const result = formatLintResult(issues, input);

      const issue = result.fixable[0];
      expect(issue).toBeDefined();
      expect(issue.context.matched).toBe("  "); // The double-space
      expect(issue.context.before).toContain("brown");
      expect(issue.context.after).toContain("fox");
    });
  });

  describe("summary statistics", () => {
    it("correctly counts issues by rule", () => {
      const input = "Hello  world \u2014 test  here";
      // Has: 2 double-spaces, 1 em-dash

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      const issues = lintText(input, context, { registry });
      const result = formatLintResult(issues, input);

      // Check byRule counts
      expect(result.summary.byRule["no-double-spaces"]).toBeDefined();
      expect(result.summary.byRule["no-double-spaces"].count).toBe(2);
      expect(result.summary.byRule["no-double-spaces"].fixable).toBe(true);

      expect(result.summary.byRule["no-em-dash"]).toBeDefined();
      expect(result.summary.byRule["no-em-dash"].count).toBe(1);
      expect(result.summary.byRule["no-em-dash"].fixable).toBe(true);
    });

    it("correctly counts issues by severity", () => {
      const input = "Hello  world \u2014 test";
      // no-double-spaces is "error", no-em-dash is "warning"

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      const issues = lintText(input, context, { registry });
      const result = formatLintResult(issues, input);

      // bySeverity should have all levels initialized
      expect(result.summary.bySeverity.error).toBeGreaterThanOrEqual(1);
      expect(result.summary.bySeverity.warning).toBeGreaterThanOrEqual(1);
      expect(result.summary.bySeverity.info).toBeGreaterThanOrEqual(0);
    });
  });
});
