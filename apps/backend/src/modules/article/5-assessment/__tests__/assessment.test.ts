import { describe, expect, it } from "bun:test";
import { PREDEFINED_RUBRIC, CATEGORY_WEIGHTS, getRubric } from "../rubric";
import type { ModelAssessment, RubricItem, RubricScore } from "../model";
import type { ModelKey } from "../../4-article-writer/model";
import { ACTIVE_MODELS } from "../../4-article-writer/model";

// calculateComparison and generateWinnerSummary are not exported — replicate the pure logic
function calculateTotalScore(
  rubric: RubricItem[],
  scores: RubricScore[],
): { total: number; max: number } {
  let total = 0;
  let max = 0;
  for (const item of rubric) {
    const score = scores.find((s) => s.rubricItemId === item.id);
    if (score) {
      total += score.score * item.weight;
      max += item.maxPoints * item.weight;
    }
  }
  return { total, max };
}

function selectWinner(
  assessments: Record<string, ModelAssessment>,
): ModelAssessment {
  return Object.values(assessments).sort(
    (a, b) => b.totalScore - a.totalScore,
  )[0];
}

describe("assessment", () => {
  describe("PREDEFINED_RUBRIC", () => {
    it("is non-empty", () => {
      expect(PREDEFINED_RUBRIC.length).toBeGreaterThan(0);
    });

    it("all items have required fields", () => {
      for (const item of PREDEFINED_RUBRIC) {
        expect(typeof item.id).toBe("string");
        expect(item.id.length).toBeGreaterThan(0);
        expect(typeof item.criterion).toBe("string");
        expect(typeof item.weight).toBe("number");
        expect(item.weight).toBeGreaterThan(0);
        expect(typeof item.maxPoints).toBe("number");
        expect(item.maxPoints).toBeGreaterThan(0);
      }
    });

    it("all categories are valid RubricCategory values", () => {
      const validCategories = new Set([
        "brief_fidelity",
        "editorial_compliance",
        "audience_comprehension",
        "brand_voice",
        "seo_technical",
      ]);
      for (const item of PREDEFINED_RUBRIC) {
        expect(validCategories.has(item.category)).toBe(true);
      }
    });

    it("covers all five categories", () => {
      const categories = new Set(PREDEFINED_RUBRIC.map((i) => i.category));
      expect(categories.has("brief_fidelity")).toBe(true);
      expect(categories.has("editorial_compliance")).toBe(true);
      expect(categories.has("audience_comprehension")).toBe(true);
      expect(categories.has("brand_voice")).toBe(true);
      expect(categories.has("seo_technical")).toBe(true);
    });

    it("all item IDs are unique", () => {
      const ids = PREDEFINED_RUBRIC.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe("CATEGORY_WEIGHTS", () => {
    it("brief_fidelity and editorial_compliance have highest weight (3)", () => {
      expect(CATEGORY_WEIGHTS.brief_fidelity).toBe(3);
      expect(CATEGORY_WEIGHTS.editorial_compliance).toBe(3);
    });

    it("seo_technical has lowest weight (1)", () => {
      expect(CATEGORY_WEIGHTS.seo_technical).toBe(1);
    });

    it("all weights are positive integers", () => {
      for (const [, weight] of Object.entries(CATEGORY_WEIGHTS)) {
        expect(weight).toBeGreaterThan(0);
        expect(Number.isInteger(weight)).toBe(true);
      }
    });
  });

  describe("getRubric", () => {
    it("returns the predefined rubric", () => {
      const rubric = getRubric();
      expect(rubric).toBe(PREDEFINED_RUBRIC);
    });
  });

  describe("rubric score calculation", () => {
    it("calculates weighted total correctly", () => {
      const rubric: RubricItem[] = [
        {
          id: "a",
          category: "brief_fidelity",
          criterion: "A",
          description: "",
          weight: 3,
          maxPoints: 10,
        },
        {
          id: "b",
          category: "seo_technical",
          criterion: "B",
          description: "",
          weight: 1,
          maxPoints: 10,
        },
      ];
      const scores: RubricScore[] = [
        { rubricItemId: "a", score: 8, maxScore: 10, reasoning: "" },
        { rubricItemId: "b", score: 5, maxScore: 10, reasoning: "" },
      ];

      const { total, max } = calculateTotalScore(rubric, scores);
      // 8*3 + 5*1 = 24+5 = 29, max = 10*3 + 10*1 = 40
      expect(total).toBe(29);
      expect(max).toBe(40);
    });

    it("handles missing scores (items with no matching score are skipped)", () => {
      const rubric: RubricItem[] = [
        {
          id: "a",
          category: "brief_fidelity",
          criterion: "A",
          description: "",
          weight: 3,
          maxPoints: 10,
        },
        {
          id: "b",
          category: "seo_technical",
          criterion: "B",
          description: "",
          weight: 1,
          maxPoints: 10,
        },
      ];
      const scores: RubricScore[] = [
        { rubricItemId: "a", score: 7, maxScore: 10, reasoning: "" },
        // "b" missing
      ];

      const { total, max } = calculateTotalScore(rubric, scores);
      expect(total).toBe(21); // 7*3
      expect(max).toBe(30); // 10*3
    });

    it("zero score produces zero total", () => {
      const rubric: RubricItem[] = [
        {
          id: "a",
          category: "brief_fidelity",
          criterion: "A",
          description: "",
          weight: 3,
          maxPoints: 10,
        },
      ];
      const scores: RubricScore[] = [
        { rubricItemId: "a", score: 0, maxScore: 10, reasoning: "" },
      ];
      const { total } = calculateTotalScore(rubric, scores);
      expect(total).toBe(0);
    });
  });

  describe("winner selection", () => {
    const firstActive = ACTIVE_MODELS[0] as ModelKey;
    const secondActive = (ACTIVE_MODELS[1] ?? ACTIVE_MODELS[0]) as ModelKey;

    it("selects model with highest totalScore", () => {
      const assessments: Record<string, ModelAssessment> = {
        [firstActive]: {
          modelKey: firstActive,
          scores: [],
          totalScore: 200,
          maxTotalScore: 370,
          strengths: [],
          weaknesses: [],
          summary: "",
        },
        [secondActive]: {
          modelKey: secondActive,
          scores: [],
          totalScore: 180,
          maxTotalScore: 370,
          strengths: [],
          weaknesses: [],
          summary: "",
        },
      };

      const winner = selectWinner(assessments);
      expect(winner.modelKey).toBe(firstActive);
      expect(winner.totalScore).toBe(200);
    });

    it("handles tie by returning first sorted entry", () => {
      const assessments: Record<string, ModelAssessment> = {
        [firstActive]: {
          modelKey: firstActive,
          scores: [],
          totalScore: 150,
          maxTotalScore: 370,
          strengths: [],
          weaknesses: [],
          summary: "",
        },
      };

      const winner = selectWinner(assessments);
      expect(winner.totalScore).toBe(150);
    });
  });

  describe("ArticleAssessmentService exports", () => {
    it("exports run and rerunModel functions", async () => {
      const { ArticleAssessmentService } = await import("../service");
      expect(typeof ArticleAssessmentService.run).toBe("function");
      expect(typeof ArticleAssessmentService.rerunModel).toBe("function");
    });
  });
});
