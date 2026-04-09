import type { ResearcherData } from "../2-researcher/service";
import type { WritingPlanData } from "./model";
import { z } from "zod";

import { generateObject } from "../../../ai";
import { ArticleRepository } from "../db";
import { PromptRepository } from "../prompts";
import { runStep } from "../utils";

export const ArticleWritingPlanService = { run };

const writingPlanSchema = z.object({
  structure: z
    .string()
    .describe("The complete article structure/outline in markdown format"),
});

interface WritingPlanRunOptions {
  abortSignal?: AbortSignal;
}

async function run(workflowId: string, options?: WritingPlanRunOptions) {
  const { abortSignal } = options ?? {};

  await runStep(
    {
      workflowId,
      step: 3,
      runningMessage: "Generating article structure...",
      completeMessage: "Writing plan complete.",
    },
    async (ctx) => {
      const metadata = await ArticleRepository.getMetadata(workflowId);

      // Check if user provided a pre-defined article structure
      if (metadata.articleStructure?.trim()) {
        ctx.updateMessage("Using provided article structure...");

        // Save the user-provided structure as step data
        const data: WritingPlanData = {
          data: {
            structure: metadata.articleStructure,
          },
          usage: {
            durationMs: 0,
          },
        };

        await ArticleRepository.setStepData(workflowId, 3, data);
        return;
      }

      const researcherData =
        await ArticleRepository.getStepData<ResearcherData>(workflowId, 2);
      if (!researcherData?.report) {
        throw new Error("Researcher data missing — run Step 2 first");
      }
      const researchReport = researcherData.report;

      ctx.updateMessage("Analyzing research and generating outline...");

      await runWritingPlan({
        workflowId,
        title: metadata.title,
        keywords: metadata.keywords,
        wordCountMin: metadata.wordCount?.min,
        wordCountMax: metadata.wordCount?.max,
        researchReport,
        abortSignal,
      });
    },
  );
}

interface WritingPlanParams {
  workflowId: string;
  title: string;
  keywords: string;
  wordCountMin?: number;
  wordCountMax?: number;
  researchReport: string;
  abortSignal?: AbortSignal;
}

async function runWritingPlan(params: WritingPlanParams) {
  const {
    workflowId,
    title,
    keywords,
    wordCountMin,
    wordCountMax,
    researchReport,
    abortSignal,
  } = params;

  // Get template (custom or default) and render with variables
  const template = await PromptRepository.getOrDefault(
    workflowId,
    3,
    "writing-plan",
  );
  const mainPrompt = await PromptRepository.renderWithBrand(template, {
    title,
    keywords,
    wordCountMin,
    wordCountMax,
  });

  // Build combined prompt with precomputed data
  // (generateObject wrapper only supports prompt string, not messages)
  const fullPrompt = `${mainPrompt}

<Research Report>
${researchReport}
</Research Report>`;

  const { object, reasoning, usage } = await generateObject({
    schema: writingPlanSchema,
    prompt: fullPrompt,
    abortSignal,
  });

  const data: WritingPlanData = {
    data: object,
    reasoning,
    usage,
  };

  await ArticleRepository.setStepData(workflowId, 3, data);

  return { response: object, reasoning, usage };
}
