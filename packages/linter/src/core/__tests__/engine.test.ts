import type { LintContext, LintIssue, LintRule } from "../types";

import { lint, lintText } from "../engine";
import { createRuleRegistry } from "../registry";
import { describe, expect, it, mock } from "bun:test";

// Helper to create a simple rule that finds a pattern
function createPatternRule(
  id: string,
  pattern: RegExp,
  enabled = true,
): LintRule {
  return {
    id,
    name: `Find ${pattern}`,
    description: `Finds ${pattern} in text`,
    severity: "warning",
    defaultEnabled: enabled,
    check: (text: string, _context: LintContext): LintIssue[] => {
      const issues: LintIssue[] = [];
      const regex = new RegExp(pattern, "g");
      const matches = text.matchAll(regex);
      for (const match of matches) {
        issues.push({
          ruleId: id,
          ruleName: `Find ${pattern}`,
          message: `Found pattern at offset ${match.index}`,
          severity: "warning",
          startOffset: match.index ?? 0,
          endOffset: (match.index ?? 0) + match[0].length,
        });
      }
      return issues;
    },
  };
}

describe("lintText", () => {
  it("returns empty array when no rules", () => {
    const registry = createRuleRegistry();
    const context: LintContext = {
      fullText: "test",
      blockIndex: 0,
      allBlocks: ["test"],
    };
    const issues = lintText("test", context, { registry });
    expect(issues).toEqual([]);
  });

  it("finds issues with enabled rules", () => {
    const rule = createPatternRule("double-space", / {2}/);
    const registry = createRuleRegistry([rule]);
    const context: LintContext = {
      fullText: "hello  world",
      blockIndex: 0,
      allBlocks: ["hello  world"],
    };
    const issues = lintText("hello  world", context, { registry });
    expect(issues).toHaveLength(1);
    expect(issues[0].ruleId).toBe("double-space");
    expect(issues[0].startOffset).toBe(5);
  });

  it("skips disabled rules by default", () => {
    const rule = createPatternRule("disabled-rule", /test/, false);
    const registry = createRuleRegistry([rule]);
    const context: LintContext = {
      fullText: "test",
      blockIndex: 0,
      allBlocks: ["test"],
    };
    const issues = lintText("test", context, { registry });
    expect(issues).toEqual([]);
  });

  it("respects config.enabledRules override", () => {
    const rule = createPatternRule("disabled-rule", /test/, false);
    const registry = createRuleRegistry([rule]);
    const context: LintContext = {
      fullText: "test",
      blockIndex: 0,
      allBlocks: ["test"],
    };
    const issues = lintText("test", context, {
      registry,
      config: { enabledRules: { "disabled-rule": true }, ruleOptions: {} },
    });
    expect(issues).toHaveLength(1);
  });

  it("can disable default-enabled rules via config", () => {
    const rule = createPatternRule("enabled-rule", /test/, true);
    const registry = createRuleRegistry([rule]);
    const context: LintContext = {
      fullText: "test",
      blockIndex: 0,
      allBlocks: ["test"],
    };
    const issues = lintText("test", context, {
      registry,
      config: { enabledRules: { "enabled-rule": false }, ruleOptions: {} },
    });
    expect(issues).toEqual([]);
  });

  it("passes merged options to rule", () => {
    const checkFn = mock(() => []);
    const rule: LintRule = {
      id: "options-rule",
      name: "Options Rule",
      description: "Tests options",
      severity: "warning",
      defaultEnabled: true,
      options: { defaultOpt: "default" },
      check: checkFn,
    };
    const registry = createRuleRegistry([rule]);
    const context: LintContext = {
      fullText: "test",
      blockIndex: 0,
      allBlocks: ["test"],
    };
    lintText("test", context, {
      registry,
      config: {
        enabledRules: {},
        ruleOptions: { "options-rule": { customOpt: "custom" } },
      },
    });
    expect(checkFn).toHaveBeenCalledWith(
      "test",
      expect.objectContaining({
        options: { defaultOpt: "default", customOpt: "custom" },
      }),
    );
  });
});

describe("lint", () => {
  it("lints multiple blocks", () => {
    const rule = createPatternRule("double-space", / {2}/);
    const registry = createRuleRegistry([rule]);
    const result = lint(["hello  world", "foo  bar  baz"], { registry });
    expect(result.issues).toHaveLength(3); // 1 in first block, 2 in second
  });

  it("provides correct context to each block", () => {
    const checkFn = mock(() => []);
    const rule: LintRule = {
      id: "context-rule",
      name: "Context Rule",
      description: "Tests context",
      severity: "warning",
      defaultEnabled: true,
      check: checkFn,
    };
    const registry = createRuleRegistry([rule]);
    lint(["block1", "block2"], { registry });

    expect(checkFn).toHaveBeenCalledTimes(2);
    expect(checkFn).toHaveBeenNthCalledWith(
      1,
      "block1",
      expect.objectContaining({
        blockIndex: 0,
        allBlocks: ["block1", "block2"],
        fullText: "block1\n\nblock2",
      }),
    );
    expect(checkFn).toHaveBeenNthCalledWith(
      2,
      "block2",
      expect.objectContaining({
        blockIndex: 1,
        allBlocks: ["block1", "block2"],
        fullText: "block1\n\nblock2",
      }),
    );
  });

  it("returns LintResult with issues array", () => {
    const registry = createRuleRegistry();
    const result = lint(["test"], { registry });
    expect(result).toHaveProperty("issues");
    expect(Array.isArray(result.issues)).toBe(true);
  });
});
