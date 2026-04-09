"use client";

import { api } from "@/lib/eden/client";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import { useWorkflowStore } from "@/stores/workflow-store";
import type { ArticleStudioSnapshot } from "@/types/studio";

import { workflowSteps } from "../types";

/**
 * Fetch step data from backend and update workflow store.
 * Can be called from components or the connection hook.
 */
export async function fetchStepData(
  workflowId: string,
  stepId: string,
): Promise<void> {
  if (PREVIEW_MODE) {
    return;
  }

  try {
    if (stepId === "keyword-research") {
      const response = await api.article
        .pipeline({ pipelineId: workflowId })
        .get();
      const state = response.data;

      if (state?.results && typeof state.results === "object") {
        const keywordResearch = (state.results as Record<string, unknown>)
          .keywordResearch;
        if (keywordResearch) {
          useWorkflowStore.getState().setStepData(stepId, {
            ...(keywordResearch as Record<string, unknown>),
            selectedKeyword:
              (state.results as Record<string, unknown>).selectedTarget &&
              typeof (state.results as Record<string, unknown>)
                .selectedTarget === "object"
                ? (
                    (state.results as Record<string, unknown>)
                      .selectedTarget as Record<string, unknown>
                  ).keyword
                : undefined,
          });
        }
      }
      return;
    }

    const step = workflowSteps.find((s) => s.id === stepId);
    if (!step) return;

    const response = await api.article
      .data({ workflowId })
      .step({ step: step.step.toString() })
      .get();

    if (response.data) {
      useWorkflowStore.getState().setStepData(stepId, response.data);
    }
  } catch (error) {
    console.error(`Failed to fetch step data for step ${stepId}:`, error);
  }
}

/**
 * Fetch per-model data for step 4 (Article Writer) and update workflow store.
 */
export async function fetchModelData(
  workflowId: string,
  modelKey: string,
): Promise<void> {
  if (PREVIEW_MODE) {
    return;
  }

  try {
    const response = await api.article
      .data({ workflowId })
      .step({ step: "4" })
      .model({ modelKey })
      .get();

    if (response.data) {
      useWorkflowStore.getState().setModelData(modelKey, response.data);
    }
  } catch (error) {
    console.error(`Failed to fetch model data for ${modelKey}:`, error);
  }
}

/**
 * Fetch the studio snapshot for a workflow.
 * Returns null on any error — caller decides how to handle absence.
 */
export async function fetchStudioSnapshot(
  workflowId: string,
): Promise<ArticleStudioSnapshot | null> {
  if (PREVIEW_MODE) {
    return null;
  }

  try {
    const response = await api.article.studio({ workflowId }).snapshot.get();

    return (response.data as ArticleStudioSnapshot) ?? null;
  } catch {
    return null;
  }
}

/**
 * Hydrate model data from backend during initial status load.
 * Fetches all model data in parallel and updates statuses.
 */
export async function hydrateModelData(
  workflowId: string,
  modelKeys: string[],
  step4Status: "running" | "complete",
): Promise<number> {
  if (PREVIEW_MODE) {
    return 0;
  }

  const store = useWorkflowStore.getState();
  let completedCount = 0;

  const results = await Promise.allSettled(
    modelKeys.map(async (modelKey) => {
      try {
        const response = await api.article
          .data({ workflowId })
          .step({ step: "4" })
          .model({ modelKey })
          .get();

        if (response.data) {
          store.setModelStatus(modelKey, "complete");
          store.setModelData(modelKey, response.data);
          return true;
        }
        return false;
      } catch {
        if (step4Status === "complete") {
          store.setModelStatus(modelKey, "error");
        }
        return false;
      }
    }),
  );

  completedCount = results.filter(
    (r) => r.status === "fulfilled" && r.value,
  ).length;

  return completedCount;
}
