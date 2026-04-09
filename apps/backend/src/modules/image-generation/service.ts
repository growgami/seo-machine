import { DescriptionGeneratorService } from "./1-description-generator/service";
import { ImageGeneratorService } from "./2-image-generator/service";
import { ImageGenerationRepository } from "./db";
import type { ImageGenerationMetadata } from "./model";

// Track active workflows for cancellation
const activeWorkflows = new Map<string, AbortController>();

export const ImageGenerationService = {
  generateImages,
  cancelWorkflow,
};

interface GenerateOptions {
  metadata?: ImageGenerationMetadata;
}

async function generateImages(workflowId: string, options?: GenerateOptions) {
  const { metadata } = options ?? {};

  // Create abort controller for this workflow
  const abortController = new AbortController();
  activeWorkflows.set(workflowId, abortController);

  try {
    // Save metadata if provided
    if (metadata) {
      await ImageGenerationRepository.setMetadata(workflowId, metadata);
    }

    const abortSignal = abortController.signal;

    // Step 1: Generate descriptions
    await DescriptionGeneratorService.run(workflowId, {
      metadata,
      abortSignal,
    });

    if (abortSignal.aborted) {
      throw new Error("Workflow cancelled");
    }

    // Step 2: Generate images
    await ImageGeneratorService.run(workflowId, {
      metadata,
      abortSignal,
    });

    if (abortSignal.aborted) {
      throw new Error("Workflow cancelled");
    }

    // Mark workflow as complete (watermark removal step removed — Gemini output is clean)
    await ImageGenerationRepository.setWorkflowStatus(workflowId, "complete");
  } catch (error) {
    const isCancelled =
      abortController.signal.aborted ||
      (error instanceof Error && error.name === "AbortError");
    try {
      await ImageGenerationRepository.setWorkflowStatus(
        workflowId,
        isCancelled ? "cancelled" : "error",
      );
    } catch (statusError) {
      console.error("Failed to persist workflow error status:", statusError);
    }
    throw error;
  } finally {
    activeWorkflows.delete(workflowId);
  }
}

function cancelWorkflow(workflowId: string): boolean {
  const controller = activeWorkflows.get(workflowId);
  if (controller) {
    controller.abort();
    // Don't delete here — let the finally block in generateImages() handle cleanup
    return true;
  }
  return false;
}
