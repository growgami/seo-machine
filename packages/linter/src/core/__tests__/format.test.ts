import type { RuleRegistry } from "../registry";

import { noBannedKeywordsRule } from "../../rules/no-banned-keywords";
import { noDoubleSpacesRule } from "../../rules/no-double-spaces";
import { noEmDashRule } from "../../rules/no-em-dash";
import { noTrailingSpacesRule } from "../../rules/no-trailing-spaces";
import { type FormatOptions, format } from "../format";
import { createRuleRegistry } from "../registry";
import { beforeEach, describe, expect, it } from "bun:test";

describe("format", () => {
  let registry: RuleRegistry;
  let options: FormatOptions;

  beforeEach(() => {
    registry = createRuleRegistry();
    registry.register(noDoubleSpacesRule);
    registry.register(noTrailingSpacesRule);
    registry.register(noEmDashRule);
    registry.register(noBannedKeywordsRule);
    options = { registry };
  });

  describe("single issue fixes", () => {
    it("fixes single double-space", () => {
      const result = format("hello  world", options);

      expect(result.text).toBe("hello world");
      expect(result.appliedFixes.length).toBe(1);
      expect(result.appliedFixes[0].ruleId).toBe("no-double-spaces");
      expect(result.appliedFixes[0].iteration).toBe(0);
    });

    it("fixes trailing whitespace", () => {
      // Use single trailing space to avoid double-space rule
      const result = format("hello world ", options);

      expect(result.text).toBe("hello world");
      expect(result.appliedFixes.length).toBe(1);
      expect(result.appliedFixes[0].ruleId).toBe("no-trailing-spaces");
    });

    it("fixes em-dash", () => {
      const result = format("hello\u2014world", options);

      expect(result.text).toBe("hello - world");
      expect(result.appliedFixes.length).toBe(1);
      expect(result.appliedFixes[0].ruleId).toBe("no-em-dash");
    });
  });

  describe("multiple iterations", () => {
    it("fixes multiple double-spaces in iterations", () => {
      const result = format("hello  world  there", options);

      expect(result.text).toBe("hello world there");
      expect(result.appliedFixes.length).toBe(2);
      expect(result.appliedFixes[0].ruleId).toBe("no-double-spaces");
      expect(result.appliedFixes[0].iteration).toBe(0);
      expect(result.appliedFixes[1].ruleId).toBe("no-double-spaces");
      expect(result.appliedFixes[1].iteration).toBe(1);
    });

    it("fixes mixed issues (double-space + em-dash)", () => {
      const result = format("hello  world\u2014test", options);

      expect(result.text).toBe("hello world - test");
      expect(result.appliedFixes.length).toBe(2);
      // First fix is double-space (appears first in text)
      expect(result.appliedFixes[0].ruleId).toBe("no-double-spaces");
      // Second fix is em-dash
      expect(result.appliedFixes[1].ruleId).toBe("no-em-dash");
    });

    it("fixes trailing space + double-space", () => {
      // "hello  world   " has:
      // 1. double-space at index 5-7
      // 2. 3 trailing spaces at 12-15 (also matches double-space rule)
      // After fix 1: "hello world   " (3 trailing spaces, matches double-space)
      // After fix 2: "hello world " (1 trailing space)
      // After fix 3: "hello world"
      const result = format("hello  world   ", options);

      expect(result.text).toBe("hello world");
      // Fixes: double-space, double-space (trailing 3), trailing-space (trailing 1)
      expect(result.appliedFixes.length).toBe(3);
    });
  });

  describe("unfixable issues", () => {
    it("ignores unfixable issues (banned keywords)", () => {
      const result = format("hello revolutionary world", options);

      // Text unchanged - banned keyword is not fixable
      expect(result.text).toBe("hello revolutionary world");
      expect(result.appliedFixes.length).toBe(0);
    });

    it("fixes fixable issues but leaves unfixable", () => {
      const result = format("hello  revolutionary world", options);

      // Double-space fixed, banned keyword remains
      expect(result.text).toBe("hello revolutionary world");
      expect(result.appliedFixes.length).toBe(1);
      expect(result.appliedFixes[0].ruleId).toBe("no-double-spaces");
    });
  });

  describe("FormatResult metadata", () => {
    it("returns empty appliedFixes when no fixable issues", () => {
      const result = format("hello world", options);

      expect(result.text).toBe("hello world");
      expect(result.appliedFixes).toEqual([]);
      expect(result.iterations).toBe(0);
      expect(result.reachedLimit).toBe(false);
    });

    it("includes correct iteration count", () => {
      const result = format("hello  world  there  now", options);

      expect(result.iterations).toBe(3);
      expect(result.appliedFixes.length).toBe(3);
    });

    it("sets reachedLimit to false when completing before limit", () => {
      const result = format("hello  world", options);

      expect(result.reachedLimit).toBe(false);
    });
  });

  describe("safety limits", () => {
    it("respects max iterations limit (10)", () => {
      // Create text with many issues to potentially exceed limit
      const manySpaces = "a  b  c  d  e  f  g  h  i  j  k  l  m  n  o";
      const result = format(manySpaces, options);

      // Should not exceed 10 iterations
      expect(result.iterations).toBeLessThanOrEqual(10);
      if (result.iterations === 10) {
        expect(result.reachedLimit).toBe(true);
      }
    });

    it("breaks on no-progress (safety against buggy rules)", () => {
      // Create a custom rule that makes no change when formatting
      const buggyRule = {
        id: "buggy-rule",
        name: "Buggy Rule",
        description: "A buggy rule that reports issues but doesn't fix them",
        severity: "error" as const,
        defaultEnabled: true,
        canFormat: true,
        check: (_text: string) => [
          {
            ruleId: "buggy-rule",
            ruleName: "Buggy Rule",
            message: "Found issue",
            severity: "error" as const,
            startOffset: 0,
            endOffset: 1,
            canFormat: true,
          },
        ],
        format: (text: string) => text, // eslint-disable-line -- Returns unchanged text (buggy!)
      };

      const buggyRegistry = createRuleRegistry();
      buggyRegistry.register(buggyRule);

      const result = format("hello", { registry: buggyRegistry });

      // Should break early due to no-progress detection
      // No fix is recorded since text didn't change, iteration stays at 0
      expect(result.text).toBe("hello");
      expect(result.iterations).toBe(0);
      expect(result.appliedFixes.length).toBe(0);
      expect(result.reachedLimit).toBe(false);
    });
  });

  describe("config options", () => {
    it("respects disabled rules in config", () => {
      const result = format("hello  world", {
        registry,
        config: {
          enabledRules: {
            "no-double-spaces": false,
          },
        },
      });

      // Double-space not fixed because rule is disabled
      expect(result.text).toBe("hello  world");
      expect(result.appliedFixes.length).toBe(0);
    });

    it("respects rule options in config", () => {
      // This test verifies config is passed through
      const result = format("hello  world", {
        registry,
        config: {
          ruleOptions: {
            "no-double-spaces": { customOption: true },
          },
        },
      });

      // Rule still works (option doesn't change behavior for this rule)
      expect(result.text).toBe("hello world");
    });
  });

  describe("edge cases", () => {
    it("handles empty string", () => {
      const result = format("", options);

      expect(result.text).toBe("");
      expect(result.appliedFixes).toEqual([]);
    });

    it("handles string with only whitespace issues", () => {
      // "   " (3 spaces) matches both double-space and trailing-space rules
      // After fix 1 (double-space): " " (1 space)
      // After fix 2 (trailing-space): ""
      const result = format("   ", options);

      expect(result.text).toBe("");
      expect(result.appliedFixes.length).toBe(2);
    });

    it("handles newlines correctly", () => {
      const result = format("hello  world\ngoodbye  there", options);

      expect(result.text).toBe("hello world\ngoodbye there");
      expect(result.appliedFixes.length).toBe(2);
    });
  });
});
