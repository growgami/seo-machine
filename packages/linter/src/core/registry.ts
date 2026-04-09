import type { LintRule } from "./types";

export interface RuleRegistry {
  getAll: () => LintRule[];
  get: (id: string) => LintRule | undefined;
  register: (rule: LintRule) => void;
  unregister: (id: string) => void;
  has: (id: string) => boolean;
}

export function createRuleRegistry(
  initialRules: LintRule[] = [],
): RuleRegistry {
  const rules = new Map<string, LintRule>();

  for (const rule of initialRules) {
    rules.set(rule.id, rule);
  }

  return {
    getAll: () => Array.from(rules.values()),
    get: (id: string) => rules.get(id),
    register: (rule: LintRule) => {
      rules.set(rule.id, rule);
    },
    unregister: (id: string) => {
      rules.delete(id);
    },
    has: (id: string) => rules.has(id),
  };
}
