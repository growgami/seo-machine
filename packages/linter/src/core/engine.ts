import type { RuleRegistry } from "./registry";
import type { LintConfig, LintContext, LintIssue, LintResult } from "./types";

export interface LintOptions {
  registry: RuleRegistry;
  config?: Partial<LintConfig>;
}

export function lintText(
  text: string,
  context: LintContext,
  options: LintOptions,
): LintIssue[] {
  const { registry, config } = options;
  const issues: LintIssue[] = [];

  const rules = registry.getAll().filter((rule) => {
    if (config?.enabledRules) {
      return config.enabledRules[rule.id] ?? rule.defaultEnabled;
    }
    return rule.defaultEnabled;
  });

  for (const rule of rules) {
    const ruleOptions = {
      ...rule.options,
      ...config?.ruleOptions?.[rule.id],
    };
    const ruleContext: LintContext = {
      ...context,
      options: ruleOptions,
    };
    const ruleIssues = rule.check(text, ruleContext);
    issues.push(...ruleIssues);
  }

  return issues;
}

export function lint(blocks: string[], options: LintOptions): LintResult {
  const fullText = blocks.join("\n\n");
  const allIssues: LintIssue[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const context: LintContext = {
      fullText,
      blockIndex: i,
      allBlocks: blocks,
    };
    const issues = lintText(blocks[i], context, options);
    allIssues.push(...issues);
  }

  return { issues: allIssues };
}
