import { describe, expect, it } from "bun:test";
import type {
  KeywordResearchResult,
  KeywordTarget,
} from "../../0-keyword-research/model";
import { DEFAULT_PIPELINE_CONFIG } from "../model";
import { buildWorkflowMetadata, PipelineOrchestrator } from "../service";

describe("PipelineOrchestrator", () => {
  describe("exports", () => {
    it("exports all expected functions", () => {
      expect(typeof PipelineOrchestrator.createPipeline).toBe("function");
      expect(typeof PipelineOrchestrator.start).toBe("function");
      expect(typeof PipelineOrchestrator.approve).toBe("function");
      expect(typeof PipelineOrchestrator.cancel).toBe("function");
      expect(typeof PipelineOrchestrator.getState).toBe("function");
      expect(typeof PipelineOrchestrator.isRunning).toBe("function");
    });
  });

  describe("DEFAULT_PIPELINE_CONFIG", () => {
    it("has mode full", () => {
      expect(DEFAULT_PIPELINE_CONFIG.mode).toBe("full");
    });

    it("has startStep 0", () => {
      expect(DEFAULT_PIPELINE_CONFIG.startStep).toBe(0);
    });

    it("has publishTarget contentful", () => {
      expect(DEFAULT_PIPELINE_CONFIG.publishTarget).toBe("contentful");
    });

    it("has approvalGates [0, 6]", () => {
      expect(DEFAULT_PIPELINE_CONFIG.approvalGates).toEqual([0, 6]);
    });
  });

  describe("isRunning", () => {
    it("returns false for unknown workflow", () => {
      expect(PipelineOrchestrator.isRunning("nonexistent-workflow-id")).toBe(
        false,
      );
    });

    it("returns false for empty string", () => {
      expect(PipelineOrchestrator.isRunning("")).toBe(false);
    });
  });

  describe("cancel", () => {
    it("returns false for non-existent pipeline", async () => {
      expect(await PipelineOrchestrator.cancel("nonexistent-pipeline-id")).toBe(
        false,
      );
    });
  });

  describe("getState", () => {
    it("is an async function (requires Redis at runtime)", () => {
      // getState delegates to Redis; we verify the contract (returns a Promise)
      // without connecting to Redis in unit tests
      const result = PipelineOrchestrator.getState("nonexistent-pipeline-id");
      expect(result).toBeInstanceOf(Promise);
      // Swallow the promise to avoid unhandled rejection in test env
      result.catch(() => {});
    });
  });

  describe("buildWorkflowMetadata", () => {
    it("preserves style fields supplied before approval", () => {
      const keywordResearch: KeywordResearchResult = {
        topic: "Stablecoins",
        clusters: [
          {
            name: "Cluster A",
            primaryKeyword: "stablecoin guide",
            keywords: ["stablecoin guide"],
            avgDifficulty: "medium",
            opportunity: 88,
          },
        ],
        targets: [],
        serpResults: [],
        contentGaps: [],
        timestamp: new Date().toISOString(),
      };
      const target: KeywordTarget = {
        keyword: "stablecoin guide",
        slug: "stablecoin-guide",
        suggestedTitle: "Stablecoin Guide",
        searchVolume: "high",
        difficulty: "medium",
        intent: "informational",
        cluster: "Cluster A",
        relatedKeywords: ["stablecoin custody"],
        contentGaps: ["practical onboarding"],
      };

      const metadata = buildWorkflowMetadata(keywordResearch, target, {
        articleType: "guide",
        targetLength: "long",
        tone: "technical",
        targetAudience: "developers",
      });

      expect(metadata.articleType).toBe("guide");
      expect(metadata.targetLength).toBe("long");
      expect(metadata.tone).toBe("technical");
      expect(metadata.targetAudience).toBe("developers");
    });
  });
});
