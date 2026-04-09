"use server";

import { tryCatch } from "@/lib/actions/utils";
import { api } from "@/lib/eden/client";

export interface StepPrompt {
  variant: string;
  name: string;
  content: string;
}

/**
 * Get all prompts for a specific step
 */
export async function getPromptsForStep(
  workflowId: string,
  stepNumber: number,
): Promise<StepPrompt[]> {
  return tryCatch("getPromptsForStep", async () => {
    const { data, error } = await api.article.prompts
      .step({
        step: String(stepNumber),
      })
      .get({
        query: { workflowId },
      });

    if (error) {
      throw new Error("Failed to fetch prompts");
    }

    return data.prompts as StepPrompt[];
  });
}

/**
 * Get a single prompt
 */
export async function getPrompt(
  workflowId: string,
  stepNumber: number,
  variant: string,
): Promise<{ template: string; name: string; isCustom: boolean }> {
  return tryCatch("getPrompt", async () => {
    const {
      data,
      error,
    } = // biome-ignore lint/suspicious/noExplicitAny: Eden Treaty dynamic route
      await (api.article.prompts as any)({
        step: String(stepNumber),
      })({
        variant,
      }).get({
        query: { workflowId },
      });

    if (error) {
      throw new Error("Failed to fetch prompt");
    }

    return {
      template: data.template as string,
      name: data.name as string,
      isCustom: data.isCustom as boolean,
    };
  });
}

/**
 * Update a prompt
 */
export async function updatePrompt(params: {
  workflowId: string;
  stepNumber: number;
  variant: string;
  template: string;
}): Promise<void> {
  return tryCatch("updatePrompt", async () => {
    const {
      error,
    } = // biome-ignore lint/suspicious/noExplicitAny: Eden Treaty dynamic route
      await (api.article.prompts as any)({
        step: String(params.stepNumber),
      })({
        variant: params.variant,
      }).put({
        workflowId: params.workflowId,
        template: params.template,
      });

    if (error) {
      throw new Error("Failed to update prompt");
    }
  });
}

/**
 * Reset a prompt to default
 */
export async function resetPrompt(
  workflowId: string,
  stepNumber: number,
  variant: string,
): Promise<string> {
  return tryCatch("resetPrompt", async () => {
    const {
      data,
      error,
    } = // biome-ignore lint/suspicious/noExplicitAny: Eden Treaty dynamic route
      await (api.article.prompts as any)({
        step: String(stepNumber),
      })({
        variant,
      }).delete({
        query: { workflowId },
      });

    if (error) {
      throw new Error("Failed to reset prompt");
    }

    return data.template as string;
  });
}
