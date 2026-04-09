import type { LintRule } from "../types";

import { keywordPreferencesRule } from "./keyword-preferences";
import { noBannedKeywordsRule } from "./no-banned-keywords";
import { noDoubleSpacesRule } from "./no-double-space";
import { noEmDashRule } from "./no-em-dash";
import { noTrailingSpacesRule } from "./no-trailing-space";
import { paragraphRules } from "./paragraph-rules";

/**
 * All built-in rules
 */
export const builtInRules: LintRule[] = [
  noDoubleSpacesRule,
  noTrailingSpacesRule,
  paragraphRules,
  noBannedKeywordsRule,
  noEmDashRule,
  keywordPreferencesRule,
];

/**
 * Create a rule registry for managing rules
 */
export function createRuleRegistry(initialRules: LintRule[] = builtInRules) {
  const rules = new Map<string, LintRule>();

  for (const rule of initialRules) {
    rules.set(rule.id, rule);
  }

  return {
    /** Get all registered rules */
    getAll: () => Array.from(rules.values()),

    /** Get a rule by ID */
    get: (id: string) => rules.get(id),

    /** Register a new rule */
    register: (rule: LintRule) => {
      rules.set(rule.id, rule);
    },

    /** Unregister a rule */
    unregister: (id: string) => {
      rules.delete(id);
    },

    /** Check if a rule exists */
    has: (id: string) => rules.has(id),
  };
}

export type RuleRegistry = ReturnType<typeof createRuleRegistry>;
