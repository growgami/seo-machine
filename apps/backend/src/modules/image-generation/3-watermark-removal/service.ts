import { ImageGenerationRepository } from "../db";
import type { ImageGeneratorData } from "../model";
import { runStep, type StepDataBase } from "../utils";

export const WatermarkRemovalService = { run };

interface RunOptions {
  abortSignal?: AbortSignal;
}

/**
 * Placeholder service for watermark removal.
 * Currently passes through images unchanged.
 * TODO: Implement actual watermark removal logic in the future.
 */
async function run(workflowId: string, _options?: RunOptions) {
  await runStep(
    {
      workflowId,
      step: 3,
      runningMessage: "Processing images...",
      completeMessage: "Image processing complete.",
    },
    async (ctx) => {
      ctx.updateMessage("Watermark removal step (placeholder)...");

      // Get images from step 2
      const step2Data =
        await ImageGenerationRepository.getStepData<StepDataBase<ImageGeneratorData>>(
          workflowId,
          2,
        );

      // For now, just pass through the images unchanged
      // TODO: Implement watermark removal logic here
      const data: StepDataBase<ImageGeneratorData> = {
        data: step2Data.data,
        usage: {
          durationMs: 0,
        },
      };

      await ImageGenerationRepository.setStepData(workflowId, 3, data);

      return data;
    },
  );
}
