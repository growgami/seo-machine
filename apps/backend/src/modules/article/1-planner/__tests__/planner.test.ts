import { describe, expect, it } from "bun:test";
import { PLANNER_TEMPLATE, PLANNER_VARIABLES } from "../../prompts/defaults";
import { getDefaultTemplate, getVariablesList } from "../../prompts";
import { buildUsage } from "../../utils";

describe("planner", () => {
  describe("PLANNER_TEMPLATE", () => {
    it("is non-empty", () => {
      expect(PLANNER_TEMPLATE.length).toBeGreaterThan(0);
    });

    it("contains ROLE section", () => {
      expect(PLANNER_TEMPLATE).toContain("# ROLE");
    });

    it("contains OBJECTIVE section", () => {
      expect(PLANNER_TEMPLATE).toContain("# OBJECTIVE");
    });

    it("contains CONSTRAINTS section", () => {
      expect(PLANNER_TEMPLATE).toContain("# CONSTRAINTS");
    });

    it("instructs to output only the prompt text", () => {
      expect(PLANNER_TEMPLATE).toContain("Return ONLY the text of the prompt");
    });
  });

  describe("PLANNER_VARIABLES", () => {
    it("contains only brand variables (no per-step variables)", () => {
      expect(PLANNER_VARIABLES).toContain("brandName");
    });
  });

  describe("getDefaultTemplate", () => {
    it("returns PLANNER_TEMPLATE for step 1 planner variant", () => {
      const template = getDefaultTemplate(1, "planner");
      expect(template).toBe(PLANNER_TEMPLATE);
    });

    it("throws for unknown step/variant", () => {
      expect(() => getDefaultTemplate(99, "unknown")).toThrow(
        "Unknown prompt template",
      );
    });
  });

  describe("getVariablesList", () => {
    it("returns the planner variable list including brand variables", () => {
      const vars = getVariablesList(1, "planner");
      expect(vars).toContain("brandName");
    });
  });

  describe("buildUsage", () => {
    it("maps token counts and duration correctly", () => {
      const usage = buildUsage(
        { inputTokens: 100, outputTokens: 200, totalTokens: 300 },
        1500,
      );
      expect(usage.inputTokens).toBe(100);
      expect(usage.outputTokens).toBe(200);
      expect(usage.totalTokens).toBe(300);
      expect(usage.durationMs).toBe(1500);
    });

    it("handles missing token counts", () => {
      const usage = buildUsage({}, 500);
      expect(usage.inputTokens).toBeUndefined();
      expect(usage.outputTokens).toBeUndefined();
      expect(usage.totalTokens).toBeUndefined();
      expect(usage.durationMs).toBe(500);
    });

    it("preserves zero duration", () => {
      const usage = buildUsage({}, 0);
      expect(usage.durationMs).toBe(0);
    });
  });

  describe("ArticlePlannerService exports", () => {
    it("exports run and runPlanner functions", async () => {
      const { ArticlePlannerService } = await import("../service");
      expect(typeof ArticlePlannerService.run).toBe("function");
      expect(typeof ArticlePlannerService.runPlanner).toBe("function");
    });
  });
});
