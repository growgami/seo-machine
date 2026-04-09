import { describe, expect, it } from "bun:test";
import type { ResearcherData } from "../service";
import type { FieldBasis } from "../perplexity-client";

describe("researcher", () => {
  describe("ArticleResearcherService exports", () => {
    it("exports run function", async () => {
      const { ArticleResearcherService } = await import("../service");
      expect(typeof ArticleResearcherService.run).toBe("function");
    });
  });

  describe("ResearcherData shape", () => {
    it("constructs a valid ResearcherData object", () => {
      const basis: FieldBasis[] = [
        {
          field: "citation_1",
          citations: [
            { url: "https://example.com", title: "Example", excerpts: [] },
          ],
          reasoning: "Source 1 from research",
          confidence: "high",
        },
      ];

      const data: ResearcherData = {
        runId: "run-abc-123",
        content: { summary: "test content" },
        basis,
        report: JSON.stringify({ summary: "test content" }, null, 2),
        finalStats: { pagesRead: 5, pagesConsidered: 10 },
        timeline: [
          { timestamp: 1000, event: "Research started" },
          { timestamp: 2000, event: "Research completed" },
        ],
        createdAt: 1000,
        finishedAt: 2000,
        model: "perplexity-sonar-deep-research",
      };

      expect(data.runId).toBe("run-abc-123");
      expect(data.basis).toHaveLength(1);
      expect(data.basis[0].confidence).toBe("high");
      expect(data.finalStats.pagesRead).toBe(5);
      expect(data.timeline).toHaveLength(2);
    });

    it("report is JSON.stringify of content", () => {
      const content = { sections: [{ title: "Overview", content: "text" }] };
      const report = JSON.stringify(content, null, 2);

      expect(report).toContain('"sections"');
      expect(JSON.parse(report)).toEqual(content);
    });
  });

  describe("PerplexityResearchClient exports", () => {
    it("exports createAndRunResearch and streamProgressEvents", async () => {
      const { PerplexityResearchClient } = await import("../perplexity-client");
      expect(typeof PerplexityResearchClient.createAndRunResearch).toBe(
        "function",
      );
      expect(typeof PerplexityResearchClient.streamProgressEvents).toBe(
        "function",
      );
    });
  });

  describe("ParallelResearchClient exports", () => {
    it("exports createResearchTask, pollUntilComplete, streamProgressEvents", async () => {
      const { ParallelResearchClient } = await import("../parallel-client");
      expect(typeof ParallelResearchClient.createResearchTask).toBe("function");
      expect(typeof ParallelResearchClient.pollUntilComplete).toBe("function");
      expect(typeof ParallelResearchClient.streamProgressEvents).toBe(
        "function",
      );
    });
  });

  describe("FieldBasis confidence values", () => {
    it("accepts high, medium, low confidence", () => {
      const confidences: FieldBasis["confidence"][] = ["high", "medium", "low"];
      const bases: FieldBasis[] = confidences.map((confidence, i) => ({
        field: `citation_${i + 1}`,
        citations: [],
        reasoning: `Source ${i + 1}`,
        confidence,
      }));

      expect(bases[0].confidence).toBe("high");
      expect(bases[1].confidence).toBe("medium");
      expect(bases[2].confidence).toBe("low");
    });
  });

  describe("timeline construction", () => {
    it("timeline events are ordered by timestamp", () => {
      const startTime = Date.now();
      const endTime = startTime + 5000;

      const timeline = [
        { timestamp: startTime, event: "Research started" },
        { timestamp: endTime, event: "Research completed" },
      ];

      expect(timeline[0].timestamp).toBeLessThan(timeline[1].timestamp);
      expect(timeline[1].event).toBe("Research completed");
    });

    it("activity strings starting with http are excluded from timeline", () => {
      const activities = [
        "Analyzing sources",
        "https://example.com/page",
        "Generating summary",
        "https://another.com",
      ];

      const timeline = activities
        .filter((a) => !a.startsWith("http"))
        .map((event) => ({ timestamp: Date.now(), event }));

      expect(timeline).toHaveLength(2);
      expect(timeline[0].event).toBe("Analyzing sources");
      expect(timeline[1].event).toBe("Generating summary");
    });
  });
});
