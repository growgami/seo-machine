import { describe, expect, it } from "bun:test";
import type { FactCheckerPayload } from "../model";

// FactCheckerPayload summary field pure calculations
function calcAccuracyScore(summary: FactCheckerPayload["summary"]): number {
  const { totalFacts, trueCount, mostlyTrueCount } = summary;
  if (totalFacts === 0) return 0;
  return Math.round(((trueCount + mostlyTrueCount) / totalFacts) * 100);
}

describe("fact-checker", () => {
  describe("FactCheckerPayload model", () => {
    it("overallAccuracyScore of 100 when all facts are true", () => {
      const summary: FactCheckerPayload["summary"] = {
        totalFacts: 5,
        trueCount: 5,
        mostlyTrueCount: 0,
        misleadingCount: 0,
        falseCount: 0,
        unverifiableCount: 0,
        overallAccuracyScore: 100,
      };
      expect(calcAccuracyScore(summary)).toBe(100);
    });

    it("overallAccuracyScore of 0 when all facts are false", () => {
      const summary: FactCheckerPayload["summary"] = {
        totalFacts: 4,
        trueCount: 0,
        mostlyTrueCount: 0,
        misleadingCount: 2,
        falseCount: 2,
        unverifiableCount: 0,
        overallAccuracyScore: 0,
      };
      expect(calcAccuracyScore(summary)).toBe(0);
    });

    it("partial accuracy: 3 true, 2 false out of 5 = 60%", () => {
      const summary: FactCheckerPayload["summary"] = {
        totalFacts: 5,
        trueCount: 3,
        mostlyTrueCount: 0,
        misleadingCount: 0,
        falseCount: 2,
        unverifiableCount: 0,
        overallAccuracyScore: 60,
      };
      expect(calcAccuracyScore(summary)).toBe(60);
    });

    it("mostly-true facts count towards accuracy", () => {
      const summary: FactCheckerPayload["summary"] = {
        totalFacts: 4,
        trueCount: 2,
        mostlyTrueCount: 2,
        misleadingCount: 0,
        falseCount: 0,
        unverifiableCount: 0,
        overallAccuracyScore: 100,
      };
      expect(calcAccuracyScore(summary)).toBe(100);
    });

    it("handles zero totalFacts without division by zero", () => {
      const summary: FactCheckerPayload["summary"] = {
        totalFacts: 0,
        trueCount: 0,
        mostlyTrueCount: 0,
        misleadingCount: 0,
        falseCount: 0,
        unverifiableCount: 0,
        overallAccuracyScore: 0,
      };
      expect(calcAccuracyScore(summary)).toBe(0);
    });

    it("FactCheckerData has required shape", () => {
      const data: FactCheckerPayload = {
        articleModelKey: "GEMINI_3_FLASH",
        articleTitle: "Test Title",
        facts: [],
        summary: {
          totalFacts: 0,
          trueCount: 0,
          mostlyTrueCount: 0,
          misleadingCount: 0,
          falseCount: 0,
          unverifiableCount: 0,
          overallAccuracyScore: 0,
        },
        generatedAt: Date.now(),
      };
      expect(data.articleModelKey).toBe("GEMINI_3_FLASH");
      expect(Array.isArray(data.facts)).toBe(true);
      expect(typeof data.generatedAt).toBe("number");
    });
  });

  describe("ArticleFactCheckerService exports", () => {
    it("exports run function", async () => {
      const { ArticleFactCheckerService } = await import("../service");
      expect(typeof ArticleFactCheckerService.run).toBe("function");
    });
  });
});
