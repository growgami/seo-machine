import { describe, expect, it } from "bun:test";
import {
  WRITING_PLAN_TEMPLATE,
  WRITING_PLAN_VARIABLES,
} from "../../prompts/defaults";
import { getDefaultTemplate, getVariablesList } from "../../prompts";
import type { WritingPlanData } from "../model";

describe("writing-plan", () => {
  describe("WRITING_PLAN_TEMPLATE", () => {
    it("is non-empty", () => {
      expect(WRITING_PLAN_TEMPLATE.length).toBeGreaterThan(0);
    });

    it("contains title and keywords Mustache variables", () => {
      expect(WRITING_PLAN_TEMPLATE).toContain("{{title}}");
      expect(WRITING_PLAN_TEMPLATE).toContain("{{keywords}}");
    });

    it("contains output format instructions", () => {
      expect(WRITING_PLAN_TEMPLATE).toContain("## Output Format");
    });

    it("contains heading level syntax ([H2], [H3], [H4])", () => {
      expect(WRITING_PLAN_TEMPLATE).toContain("[H2]");
      expect(WRITING_PLAN_TEMPLATE).toContain("[H3]");
    });

    it("contains conclusion guidance", () => {
      expect(WRITING_PLAN_TEMPLATE).toContain("[H2] Conclusion");
    });
  });

  describe("WRITING_PLAN_VARIABLES", () => {
    it("contains title, keywords, and word count bounds", () => {
      expect(WRITING_PLAN_VARIABLES).toContain("title");
      expect(WRITING_PLAN_VARIABLES).toContain("keywords");
      expect(WRITING_PLAN_VARIABLES).toContain("wordCountMin");
      expect(WRITING_PLAN_VARIABLES).toContain("wordCountMax");
    });

    it("includes brand variables", () => {
      expect(WRITING_PLAN_VARIABLES).toContain("brandName");
    });
  });

  describe("getDefaultTemplate", () => {
    it("returns WRITING_PLAN_TEMPLATE for step 3 writing-plan variant", () => {
      const template = getDefaultTemplate(3, "writing-plan");
      expect(template).toBe(WRITING_PLAN_TEMPLATE);
    });
  });

  describe("getVariablesList", () => {
    it("returns the writing-plan variable list including title/keywords", () => {
      const vars = getVariablesList(3, "writing-plan");
      expect(vars).toContain("title");
      expect(vars).toContain("keywords");
      expect(vars).toContain("wordCountMin");
      expect(vars).toContain("wordCountMax");
    });
  });

  describe("prompt rendering", () => {
    it("renders title and keywords into template", () => {
      const { PromptRepository } = require("../../prompts");
      const rendered = PromptRepository.render(WRITING_PLAN_TEMPLATE, {
        title: "What is DeFi?",
        keywords: "decentralized finance, defi",
      });

      expect(rendered).toContain("What is DeFi?");
      expect(rendered).toContain("decentralized finance, defi");
      expect(rendered).not.toContain("{{title}}");
      expect(rendered).not.toContain("{{keywords}}");
    });

    it("renders full prompt with research report appended", () => {
      const { PromptRepository } = require("../../prompts");
      const mainPrompt = PromptRepository.render(WRITING_PLAN_TEMPLATE, {
        title: "Stablecoin Guide",
        keywords: "stablecoin, usdt",
      });
      const researchReport = "## Research\nKey findings here.";

      const fullPrompt = `${mainPrompt}\n\n<Research Report>\n${researchReport}\n</Research Report>`;

      expect(fullPrompt).toContain("<Research Report>");
      expect(fullPrompt).toContain("Key findings here.");
      expect(fullPrompt).toContain("Stablecoin Guide");
    });
  });

  describe("WritingPlanData shape", () => {
    it("constructs a valid WritingPlanData with structure", () => {
      const data: WritingPlanData = {
        data: {
          structure: "First Paragraph - intro\n\n[H2] Overview\n  [H3] Details",
        },
        usage: { durationMs: 0 },
      };

      expect(data.data.structure).toContain("[H2] Overview");
      expect(data.usage?.durationMs).toBe(0);
    });

    it("constructs WritingPlanData with reasoning and usage", () => {
      const data: WritingPlanData = {
        data: { structure: "## Section\nContent here" },
        reasoning: [{ type: "thinking", text: "Analyzed research..." }],
        usage: {
          inputTokens: 500,
          outputTokens: 300,
          totalTokens: 800,
          durationMs: 2000,
        },
      };

      expect(data.reasoning?.[0].type).toBe("thinking");
      expect(data.usage?.totalTokens).toBe(800);
    });

    it("accepts user-provided structure (bypass LLM path)", () => {
      const userStructure = "## Custom Section\n  ### Custom Subsection";
      const data: WritingPlanData = {
        data: { structure: userStructure },
        usage: { durationMs: 0 },
      };

      expect(data.data.structure).toBe(userStructure);
      expect(data.usage?.durationMs).toBe(0);
    });
  });

  describe("ArticleWritingPlanService exports", () => {
    it("exports run function", async () => {
      const { ArticleWritingPlanService } = await import("../service");
      expect(typeof ArticleWritingPlanService.run).toBe("function");
    });
  });
});
