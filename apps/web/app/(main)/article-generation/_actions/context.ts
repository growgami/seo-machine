"use server";

import { tryCatch } from "@/lib/actions/utils";
import { api } from "@/lib/eden/client";

export interface ContextFile {
  id: string;
  name: string;
  content: string;
  scope: "global" | number;
  isDefault?: boolean;
}

/**
 * Get all context files applicable to a specific step (global + step-specific)
 */
export async function getContextFilesForStep(
  workflowId: string,
  stepNumber: number,
): Promise<ContextFile[]> {
  return tryCatch("getContextFilesForStep", async () => {
    const { data, error } = await api.article.context["for-step"]({
      step: String(stepNumber),
    }).get({
      query: { workflowId },
    });

    if (error) {
      throw new Error("Failed to fetch context files");
    }

    return data.files as ContextFile[];
  });
}

/**
 * Get global context files only
 */
export async function getGlobalContextFiles(
  workflowId: string,
): Promise<ContextFile[]> {
  return tryCatch("getGlobalContextFiles", async () => {
    const { data, error } = await api.article.context.global.get({
      query: { workflowId },
    });

    if (error) {
      throw new Error("Failed to fetch global context files");
    }

    return data.files as ContextFile[];
  });
}

/**
 * Get step-specific context files only
 */
export async function getStepContextFiles(
  workflowId: string,
  stepNumber: number,
): Promise<ContextFile[]> {
  return tryCatch("getStepContextFiles", async () => {
    const { data, error } = await api.article.context
      .step({
        step: String(stepNumber),
      })
      .get({
        query: { workflowId },
      });

    if (error) {
      throw new Error("Failed to fetch step context files");
    }

    return data.files as ContextFile[];
  });
}

/**
 * Create a new context file
 */
export async function createContextFile(params: {
  workflowId: string;
  name: string;
  content: string;
  scope: "global" | number;
}): Promise<ContextFile> {
  return tryCatch("createContextFile", async () => {
    const { data, error } = await api.article.context.post({
      workflowId: params.workflowId,
      name: params.name,
      content: params.content,
      scope: String(params.scope),
    });

    if (error) {
      throw new Error("Failed to create context file");
    }

    return data.file as ContextFile;
  });
}

/**
 * Update an existing context file
 */
export async function updateContextFile(params: {
  workflowId: string;
  scope: "global" | number;
  id: string;
  name?: string;
  content?: string;
}): Promise<ContextFile> {
  return tryCatch("updateContextFile", async () => {
    const { data, error } = await api.article
      .context({
        scope: String(params.scope),
      })({
        id: params.id,
      })
      .put({
        workflowId: params.workflowId,
        name: params.name,
        content: params.content,
      });

    if (error) {
      throw new Error("Failed to update context file");
    }

    return data.file as ContextFile;
  });
}

/**
 * Delete a context file
 */
export async function deleteContextFile(
  workflowId: string,
  scope: "global" | number,
  id: string,
): Promise<void> {
  return tryCatch("deleteContextFile", async () => {
    // biome-ignore lint/suspicious/noExplicitAny: Eden Treaty dynamic route
    const { error } = await (api.article.context as any)({
      scope: String(scope),
    })({
      id,
    }).delete({
      query: { workflowId },
    });

    if (error) {
      throw new Error("Failed to delete context file");
    }
  });
}

/**
 * Get list of steps that support context files
 */
export async function getContextEnabledSteps(): Promise<number[]> {
  return tryCatch("getContextEnabledSteps", async () => {
    const { data, error } = await api.article.context.steps.get();

    if (error) {
      throw new Error("Failed to fetch steps");
    }

    return data.steps;
  });
}
