import type {
  DescriptionGeneratorData,
  GeneratedDescription,
  ImageGenerationMetadata,
} from "../model";
import { createDescriptionsUpdate } from "@seo-machine/ws/image-generation";
import { generateText } from "ai";

import { getProvider, MODELS } from "../../../ai";
import { ImageGenerationWS } from "../connections";
import { ImageGenerationRepository } from "../db";
import { buildUsage, runStep, type StepDataBase } from "../utils";

export const DescriptionGeneratorService = { run };

type DescriptionGeneratorStepData = StepDataBase<DescriptionGeneratorData>;

interface RunOptions {
  metadata?: ImageGenerationMetadata;
  abortSignal?: AbortSignal;
}

const PROMPT_A_TEMPLATE = `I need a brief visual concept for a flat, isometric-style illustration for a blog article.

Article Title: {{title}}
Article Description: {{description}}

Based on this article, give me a single short sentence (under 30 words) describing what the illustration should show.
Use this format: "[Concept A] (brief visual look) vs/connected to [Concept B] (brief visual look) - connected by a pathway"

Rules:
- Describe what things LOOK LIKE in simple terms (colors, shapes), not abstract ideas
- Keep it under 30 words
- Use plain language, not technical 3D terms
- Include a color for each element.

Respond with ONLY the description sentence, nothing else.`;

async function run(workflowId: string, options?: RunOptions) {
  let { metadata } = options ?? {};
  const { abortSignal } = options ?? {};

  await runStep(
    {
      workflowId,
      step: 1,
      runningMessage: "Generating visual descriptions...",
      completeMessage: "Visual descriptions generated.",
    },
    async (ctx) => {
      if (!metadata) {
        metadata = await ImageGenerationRepository.getMetadata(workflowId);
      }

      const { variationCount } = metadata;
      if (!variationCount || variationCount < 1) {
        throw new Error("Metadata missing or invalid variationCount");
      }
      const descriptions: GeneratedDescription[] = [];

      const provider = getProvider(MODELS.GEMINI_3_PRO.provider);
      const model = provider(MODELS.GEMINI_3_PRO.id);

      const prompt = PROMPT_A_TEMPLATE.replace(
        "{{title}}",
        metadata.title,
      ).replace("{{description}}", metadata.description);

      let totalInputTokens = 0;
      let totalOutputTokens = 0;
      const startTime = performance.now();

      // Generate N variations
      for (let i = 0; i < variationCount; i++) {
        ctx.updateMessage(
          `Generating description ${i + 1} of ${variationCount}...`,
        );

        const { text, usage } = await generateText({
          model,
          prompt,
          temperature: 0.9, // Higher temperature for variation
          abortSignal,
        });

        descriptions.push({
          index: i,
          description: text.trim(),
        });

        totalInputTokens += usage?.inputTokens ?? 0;
        totalOutputTokens += usage?.outputTokens ?? 0;
      }

      const durationMs = Math.floor(performance.now() - startTime);

      const data: DescriptionGeneratorStepData = {
        data: { descriptions },
        usage: buildUsage(
          {
            inputTokens: totalInputTokens,
            outputTokens: totalOutputTokens,
            totalTokens: totalInputTokens + totalOutputTokens,
          },
          durationMs,
        ),
      };

      await ImageGenerationRepository.setStepData(workflowId, 1, data);

      // Broadcast descriptions to connected clients
      ImageGenerationWS.broadcastEvent(
        workflowId,
        createDescriptionsUpdate(workflowId, descriptions),
      );

      return data;
    },
  );
}
