import type { RuleRegistry } from "./registry";
import type { LintConfig, LintIssue } from "./types";

import { lintText } from "./engine";

export interface FormatOptions {
  registry: RuleRegistry;
  config?: Partial<LintConfig>;
}

export interface FormatResult {
  text: string;
  appliedFixes: Array<{ ruleId: string; iteration: number }>;
  iterations: number;
  reachedLimit: boolean;
}

const MAX_ITERATIONS = 10;

/**
 * Formats text by applying fixable rules iteratively.
 *
 * Strategy:
 * 1. Lint text to find all issues
 * 2. Filter to fixable issues only (canFormat: true AND rule has format function)
 * 3. Apply first fix only (rule registration order determines priority)
 * 4. Re-scan and repeat until clean or max iterations reached
 *
 * Safety features:
 * - Max iterations limit (10) prevents infinite loops
 * - No-progress detection breaks loop on buggy rules
 */
export function format(text: string, options: FormatOptions): FormatResult {
  const { registry, config } = options;
  let current = text;
  let iteration = 0;
  const appliedFixes: Array<{ ruleId: string; iteration: number }> = [];

  while (iteration < MAX_ITERATIONS) {
    const context = {
      fullText: current,
      blockIndex: 0,
      allBlocks: [current],
    };

    const issues = lintText(current, context, { registry, config });

    // Filter to fixable issues only
    const fixableIssues = issues.filter((issue: LintIssue) => {
      if (!issue.canFormat) return false;
      const rule = registry.get(issue.ruleId);
      return rule?.canFormat && rule?.format;
    });

    if (fixableIssues.length === 0) break;

    // Apply first fix only (rule registration order = priority)
    const issue = fixableIssues[0];
    const rule = registry.get(issue.ruleId);

    if (rule?.format) {
      const before = current;
      current = rule.format(current, issue);

      // Safety: detect no-progress (prevents infinite loop on buggy rules)
      if (current === before) {
        break;
      }

      appliedFixes.push({ ruleId: issue.ruleId, iteration });
    }

    iteration++;
  }

  return {
    text: current,
    appliedFixes,
    iterations: iteration,
    reachedLimit: iteration >= MAX_ITERATIONS,
  };
}
