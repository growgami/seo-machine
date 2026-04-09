import type { WorkflowMetadataDto } from "../db";
import { generateText } from "ai";

import {
  DEFAULT_MODEL_KEY,
  DEFAULT_SYSTEM_PROMPT,
  getModel,
} from "../../../ai";
import { ArticleRepository } from "../db";
import { buildUserMessage } from "../messages";
import { PromptRepository } from "../prompts";
import { buildUsage, runStep, type StepDataBase } from "../utils";

export const ArticlePlannerService = { run, runPlanner };

// Step-specific payload
interface PlannerPayload {
  prompt: string;
}

type PlannerData = StepDataBase<PlannerPayload>;

interface PlannerRunOptions {
  metadata?: WorkflowMetadataDto;
  abortSignal?: AbortSignal;
}

async function run(workflowId: string, options?: PlannerRunOptions) {
  let { metadata } = options ?? {};
  const { abortSignal } = options ?? {};

  await runStep(
    {
      workflowId,
      step: 1,
      runningMessage: "Planner is running.",
      completeMessage: "Planner is complete.",
    },
    async (ctx) => {
      if (!metadata) {
        const savedMetadata = await ArticleRepository.getMetadata(workflowId);

        if (!savedMetadata) {
          throw new Error("Metadata is required to run planner");
        }

        metadata = savedMetadata;
      }

      await runPlanner(workflowId, metadata, ctx, abortSignal);
    },
  );
}

interface StepContext {
  updateMessage: (message: string) => void;
  broadcast: () => void;
  stepStatus: unknown;
}

async function runPlanner(
  workflowId: string,
  _params: WorkflowMetadataDto, // Article data now read from context files
  ctx: StepContext,
  abortSignal?: AbortSignal,
) {
  const startTime = performance.now();

  ctx.updateMessage("Loading prompt template...");

  // Get template (no Mustache variables - article data passed via context files)
  const template = await PromptRepository.getOrDefault(
    workflowId,
    1,
    "planner",
  );
  const mainPrompt = await PromptRepository.renderWithBrand(template, {});

  ctx.updateMessage("Generating research focus prompt...");

  // Build user message - Article Data is read automatically from context files
  const userMessage = await buildUserMessage({
    workflowId,
    stepNumber: 1,
    mainPrompt,
  });

  // Use generateText with messages API (system prompt stays separate)
  const { text, reasoning, usage } = await generateText({
    model: getModel({ modelKey: DEFAULT_MODEL_KEY }),
    system: DEFAULT_SYSTEM_PROMPT,
    messages: [userMessage],
    abortSignal,
  });

  if (!text.trim()) {
    throw new Error("Planner returned empty response");
  }

  const durationMs = Math.floor(performance.now() - startTime);

  const data: PlannerData = {
    data: {
      prompt: text,
    },
    reasoning,
    usage: buildUsage(usage, durationMs),
  };

  await ArticleRepository.setStepData(workflowId, 1, data);

  return {
    response: { prompt: text },
    reasoning,
    usage: data.usage,
  };
}
