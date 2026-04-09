import type { LintRule } from "../types";

import { createRuleRegistry } from "../registry";
import { describe, expect, it } from "bun:test";

const mockRule: LintRule = {
  id: "test-rule",
  name: "Test Rule",
  description: "A test rule",
  severity: "warning",
  defaultEnabled: true,
  check: () => [],
};

const mockRule2: LintRule = {
  id: "test-rule-2",
  name: "Test Rule 2",
  description: "Another test rule",
  severity: "error",
  defaultEnabled: false,
  check: () => [],
};

describe("createRuleRegistry", () => {
  it("creates empty registry", () => {
    const registry = createRuleRegistry();
    expect(registry.getAll()).toEqual([]);
  });

  it("initializes with rules", () => {
    const registry = createRuleRegistry([mockRule]);
    expect(registry.getAll()).toHaveLength(1);
    expect(registry.get("test-rule")).toBe(mockRule);
  });

  it("registers rules", () => {
    const registry = createRuleRegistry();
    registry.register(mockRule);
    expect(registry.has("test-rule")).toBe(true);
    expect(registry.get("test-rule")).toBe(mockRule);
  });

  it("unregisters rules", () => {
    const registry = createRuleRegistry([mockRule]);
    registry.unregister("test-rule");
    expect(registry.has("test-rule")).toBe(false);
    expect(registry.get("test-rule")).toBeUndefined();
  });

  it("handles multiple rules", () => {
    const registry = createRuleRegistry([mockRule, mockRule2]);
    expect(registry.getAll()).toHaveLength(2);
    expect(registry.has("test-rule")).toBe(true);
    expect(registry.has("test-rule-2")).toBe(true);
  });

  it("overwrites rule with same id", () => {
    const registry = createRuleRegistry([mockRule]);
    const updatedRule = { ...mockRule, name: "Updated Name" };
    registry.register(updatedRule);
    expect(registry.get("test-rule")?.name).toBe("Updated Name");
    expect(registry.getAll()).toHaveLength(1);
  });
});
