import type { LintIssue, LintSeverity } from "../types";

import { type FormattedLintResult, formatLintResult } from "../output";
import { describe, expect, test } from "bun:test";

// Helper to create test issues
function createIssue(
  overrides: Partial<LintIssue> & { startOffset: number; endOffset: number },
): LintIssue {
  return {
    ruleId: "test-rule",
    ruleName: "Test Rule",
    message: "Test message",
    severity: "warning" as LintSeverity,
    canFormat: false,
    ...overrides,
  };
}

describe("formatLintResult", () => {
  describe("empty issues", () => {
    test("returns isClean true when no issues exist", () => {
      const result = formatLintResult([], "some text");

      expect(result.isClean).toBe(true);
    });

    test("returns empty arrays when no issues exist", () => {
      const result = formatLintResult([], "some text");

      expect(result.fixable).toEqual([]);
      expect(result.unfixable).toEqual([]);
    });

    test("returns zero counts when no issues exist", () => {
      const result = formatLintResult([], "some text");

      expect(result.summary.total).toBe(0);
      expect(result.summary.fixableCount).toBe(0);
      expect(result.summary.unfixableCount).toBe(0);
      expect(result.summary.byRule).toEqual({});
      expect(result.summary.bySeverity).toEqual({
        error: 0,
        warning: 0,
        info: 0,
      });
    });
  });

  describe("single fixable issue", () => {
    test("places fixable issue in fixable array", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "double-space",
          startOffset: 5,
          endOffset: 6,
          canFormat: true,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.fixable.length).toBe(1);
      expect(result.unfixable.length).toBe(0);
      expect(result.fixable[0].ruleId).toBe("double-space");
    });

    test("isClean is false when fixable issue exists", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 5,
          endOffset: 6,
          canFormat: true,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.isClean).toBe(false);
    });

    test("counts match for single fixable issue", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 5,
          endOffset: 6,
          canFormat: true,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.total).toBe(1);
      expect(result.summary.fixableCount).toBe(1);
      expect(result.summary.unfixableCount).toBe(0);
    });
  });

  describe("single unfixable issue", () => {
    test("places unfixable issue in unfixable array", () => {
      const text = "hello revolutionary world";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "banned-keyword",
          startOffset: 6,
          endOffset: 19,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable.length).toBe(1);
      expect(result.fixable.length).toBe(0);
      expect(result.unfixable[0].ruleId).toBe("banned-keyword");
    });

    test("treats undefined canFormat as unfixable", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 0,
          endOffset: 5,
          canFormat: undefined,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable.length).toBe(1);
      expect(result.fixable.length).toBe(0);
    });

    test("counts match for single unfixable issue", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 0,
          endOffset: 5,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.total).toBe(1);
      expect(result.summary.fixableCount).toBe(0);
      expect(result.summary.unfixableCount).toBe(1);
    });
  });

  describe("mixed issues", () => {
    test("partitions issues into fixable and unfixable arrays", () => {
      const text = "hello world test here";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "fixable-rule",
          startOffset: 0,
          endOffset: 5,
          canFormat: true,
        }),
        createIssue({
          ruleId: "unfixable-rule",
          startOffset: 6,
          endOffset: 11,
          canFormat: false,
        }),
        createIssue({
          ruleId: "fixable-rule",
          startOffset: 12,
          endOffset: 16,
          canFormat: true,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.fixable.length).toBe(2);
      expect(result.unfixable.length).toBe(1);
    });

    test("sorts issues by startOffset within each group", () => {
      const text = "hello world test here more text";
      const issues: LintIssue[] = [
        // Out of order: last position first
        createIssue({
          ruleId: "rule-c",
          startOffset: 22,
          endOffset: 26,
          canFormat: true,
        }),
        createIssue({
          ruleId: "rule-a",
          startOffset: 0,
          endOffset: 5,
          canFormat: true,
        }),
        createIssue({
          ruleId: "rule-b",
          startOffset: 12,
          endOffset: 16,
          canFormat: true,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.fixable[0].ruleId).toBe("rule-a");
      expect(result.fixable[1].ruleId).toBe("rule-b");
      expect(result.fixable[2].ruleId).toBe("rule-c");
    });

    test("sorts unfixable issues by position independently", () => {
      const text = "hello world test here";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "rule-z",
          startOffset: 12,
          endOffset: 16,
          canFormat: false,
        }),
        createIssue({
          ruleId: "rule-y",
          startOffset: 0,
          endOffset: 5,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].ruleId).toBe("rule-y");
      expect(result.unfixable[1].ruleId).toBe("rule-z");
    });
  });

  describe("position formatting", () => {
    test("includes offset in position", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 6,
          endOffset: 11,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].position.start.offset).toBe(6);
      expect(result.unfixable[0].position.end.offset).toBe(11);
    });

    test("includes 1-based line number in position", () => {
      const text = "line one\nline two\nline three";
      // "two" is at offset 14-17 on line 2
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 14,
          endOffset: 17,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].position.start.line).toBe(2);
    });

    test("includes 1-based column number in position", () => {
      const text = "hello world";
      // "world" starts at offset 6, column 7 (1-based)
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 6,
          endOffset: 11,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].position.start.column).toBe(7);
    });

    test("includes end position with line and column", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 6,
          endOffset: 11,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].position.end.line).toBe(1);
      expect(result.unfixable[0].position.end.column).toBe(12);
    });
  });

  describe("context extraction", () => {
    test("includes before, matched, after in context", () => {
      const text = "hello world here";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 6,
          endOffset: 11,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].context.before).toBe("hello ");
      expect(result.unfixable[0].context.matched).toBe("world");
      expect(result.unfixable[0].context.after).toBe(" here");
    });

    test("context handles document edges", () => {
      const text = "word";
      const issues: LintIssue[] = [
        createIssue({
          startOffset: 0,
          endOffset: 4,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.unfixable[0].context.before).toBe("");
      expect(result.unfixable[0].context.matched).toBe("word");
      expect(result.unfixable[0].context.after).toBe("");
    });
  });

  describe("summary byRule", () => {
    test("counts issues by ruleId", () => {
      const text = "hello world test here now";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "rule-a",
          startOffset: 0,
          endOffset: 5,
          canFormat: true,
        }),
        createIssue({
          ruleId: "rule-a",
          startOffset: 6,
          endOffset: 11,
          canFormat: true,
        }),
        createIssue({
          ruleId: "rule-b",
          startOffset: 12,
          endOffset: 16,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.byRule["rule-a"].count).toBe(2);
      expect(result.summary.byRule["rule-b"].count).toBe(1);
    });

    test("tracks fixability in byRule", () => {
      const text = "hello world test";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "fixable-rule",
          startOffset: 0,
          endOffset: 5,
          canFormat: true,
        }),
        createIssue({
          ruleId: "unfixable-rule",
          startOffset: 6,
          endOffset: 11,
          canFormat: false,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.byRule["fixable-rule"].fixable).toBe(true);
      expect(result.summary.byRule["unfixable-rule"].fixable).toBe(false);
    });

    test("increments count for multiple issues same rule", () => {
      const text = "hello world test here now more";
      const issues: LintIssue[] = [
        createIssue({
          ruleId: "same-rule",
          startOffset: 0,
          endOffset: 5,
        }),
        createIssue({
          ruleId: "same-rule",
          startOffset: 6,
          endOffset: 11,
        }),
        createIssue({
          ruleId: "same-rule",
          startOffset: 12,
          endOffset: 16,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.byRule["same-rule"].count).toBe(3);
    });
  });

  describe("summary bySeverity", () => {
    test("counts issues by severity", () => {
      const text = "hello world test here now more";
      const issues: LintIssue[] = [
        createIssue({
          severity: "error",
          startOffset: 0,
          endOffset: 5,
        }),
        createIssue({
          severity: "error",
          startOffset: 6,
          endOffset: 11,
        }),
        createIssue({
          severity: "warning",
          startOffset: 12,
          endOffset: 16,
        }),
        createIssue({
          severity: "info",
          startOffset: 17,
          endOffset: 21,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.bySeverity.error).toBe(2);
      expect(result.summary.bySeverity.warning).toBe(1);
      expect(result.summary.bySeverity.info).toBe(1);
    });

    test("initializes all severity levels to zero", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        createIssue({
          severity: "error",
          startOffset: 0,
          endOffset: 5,
        }),
      ];

      const result = formatLintResult(issues, text);

      expect(result.summary.bySeverity.error).toBe(1);
      expect(result.summary.bySeverity.warning).toBe(0);
      expect(result.summary.bySeverity.info).toBe(0);
    });
  });

  describe("formatted issue fields", () => {
    test("includes all fields from original issue", () => {
      const text = "hello world";
      const issues: LintIssue[] = [
        {
          ruleId: "test-rule-id",
          ruleName: "Test Rule Name",
          message: "This is a test message",
          severity: "warning",
          startOffset: 0,
          endOffset: 5,
          canFormat: false,
        },
      ];

      const result = formatLintResult(issues, text);
      const formatted = result.unfixable[0];

      expect(formatted.ruleId).toBe("test-rule-id");
      expect(formatted.ruleName).toBe("Test Rule Name");
      expect(formatted.message).toBe("This is a test message");
      expect(formatted.severity).toBe("warning");
    });
  });

  describe("options", () => {
    test("accepts optional contextChars parameter", () => {
      const text = "a b c d e f g h i j k l m n target o p q r s t u v w x y z";
      const targetPos = text.indexOf("target");
      const issues: LintIssue[] = [
        createIssue({
          startOffset: targetPos,
          endOffset: targetPos + 6,
        }),
      ];

      const result = formatLintResult(issues, text, { contextChars: 5 });

      // Context should be limited
      expect(result.unfixable[0].context.before.length).toBeLessThanOrEqual(10);
    });
  });

  describe("type exports", () => {
    test("FormattedLintResult has expected shape", () => {
      const result: FormattedLintResult = formatLintResult([], "");

      // Type checking - these should compile
      expect(typeof result.isClean).toBe("boolean");
      expect(Array.isArray(result.fixable)).toBe(true);
      expect(Array.isArray(result.unfixable)).toBe(true);
      expect(typeof result.summary.total).toBe("number");
      expect(typeof result.summary.fixableCount).toBe("number");
      expect(typeof result.summary.unfixableCount).toBe("number");
      expect(typeof result.summary.byRule).toBe("object");
      expect(typeof result.summary.bySeverity).toBe("object");
    });
  });
});
