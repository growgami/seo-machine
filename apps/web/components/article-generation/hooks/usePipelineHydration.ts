"use client";

import { useCallback, useRef } from "react";

import { api } from "@/lib/eden/client";
import {
  getPreviewPipelineState,
  type PreviewPipelineState,
} from "@/lib/preview/article-generation";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import { type StatusMessage, useWorkflowStore } from "@/stores/workflow-store";

import { fetchStepData, hydrateModelData } from "../actions/workflow-actions";

interface UsePipelineHydrationOptions {
  workflowIdRef: React.MutableRefObject<string>;
  selectedModelKeysRef: React.MutableRefObject<string[]>;
  userIdRef: React.MutableRefObject<string | undefined>;
}

interface UsePipelineHydrationReturn {
  step4StatusRef: React.MutableRefObject<"running" | "complete" | null>;
  hydrateFromStatus: (status: StatusMessage) => Promise<void>;
  hydrateFromPreview: (pipeline: PreviewPipelineState | null) => void;
  loadPipelineState: () => Promise<void>;
}

export function usePipelineHydration({
  workflowIdRef,
  selectedModelKeysRef,
  userIdRef,
}: UsePipelineHydrationOptions): UsePipelineHydrationReturn {
  const step4StatusRef = useRef<"running" | "complete" | null>(null);

  const hydrateFromStatus = useCallback(async (status: StatusMessage) => {
    const store = useWorkflowStore.getState();

    store.hydrateFromStatus(status);

    const step4 = status.steps.find((s) => s.step === 4);
    if (step4 && (step4.status === "complete" || step4.status === "running")) {
      step4StatusRef.current = step4.status;
    }

    const modelKeys = selectedModelKeysRef.current;
    if (step4 && step4StatusRef.current && modelKeys.length > 0) {
      const completedCount = await hydrateModelData(
        workflowIdRef.current,
        modelKeys,
        step4StatusRef.current,
      );

      if (
        completedCount === modelKeys.length &&
        step4StatusRef.current === "running"
      ) {
        store.setStepStatus("article-writer", "complete");
        store.setStepMessage("article-writer", "Article generation complete.");
      }
    }
  }, []); // Empty deps — uses refs for dynamic values

  const hydrateFromPreview = useCallback(
    (pipeline: PreviewPipelineState | null) => {
      const store = useWorkflowStore.getState();
      store.reset();
      store.setWorkflowId(workflowIdRef.current);
      store.setLoading(false);

      if (!pipeline) {
        return;
      }

      const modelKeys = Object.keys(pipeline.modelStatuses);
      if (modelKeys.length > 0) {
        store.initializeModelState(modelKeys);
      }

      for (const [stepId, step] of Object.entries(pipeline.steps)) {
        store.setStepStatus(stepId, step.status);
        store.setStepMessage(stepId, step.message);
        if (step.data !== undefined) {
          store.setStepData(stepId, step.data);
        }
      }

      for (const [modelKey, status] of Object.entries(pipeline.modelStatuses)) {
        store.setModelStatus(modelKey, status);
      }

      for (const [modelKey, data] of Object.entries(pipeline.modelData)) {
        store.setModelData(modelKey, data);
      }

      store.setWorkflowRunning(pipeline.status === "running");
      store.setWorkflowComplete(pipeline.status === "complete");
    },
    [],
  );

  const loadPipelineState = useCallback(async () => {
    const store = useWorkflowStore.getState();

    if (PREVIEW_MODE) {
      if (!userIdRef.current) {
        store.setLoading(false);
        return;
      }
      const pipeline = getPreviewPipelineState(
        workflowIdRef.current,
        userIdRef.current,
      );
      hydrateFromPreview(pipeline);
      return;
    }

    try {
      const response = await api.article
        .pipeline({ pipelineId: workflowIdRef.current })
        .get();
      const state = response.data;

      if (!state?.results || typeof state.results !== "object") {
        return;
      }

      const results = state.results as Record<string, unknown>;
      if (results.keywordResearch) {
        store.setStepData("keyword-research", {
          ...(results.keywordResearch as Record<string, unknown>),
          selectedKeyword:
            results.selectedTarget && typeof results.selectedTarget === "object"
              ? (results.selectedTarget as Record<string, unknown>).keyword
              : undefined,
        });
        store.setStepStatus(
          "keyword-research",
          state.currentStep === 0 && state.status === "paused"
            ? "pending"
            : "complete",
        );
        store.setStepMessage(
          "keyword-research",
          state.currentStep === 0 && state.status === "paused"
            ? "Keyword research complete. Select a target to continue."
            : "Keyword target approved.",
        );
      }

      const currentStep = state.currentStep as number;
      const pipelineStatus = state.status as string;
      const stepIds = [
        "keyword-research",
        "planner",
        "researcher",
        "writing-planner",
        "article-writer",
        "article-assessment",
        "fact-checker",
        "publisher",
      ];
      for (let i = 0; i < stepIds.length; i++) {
        if (i === 0) continue;
        if (i < currentStep) {
          store.setStepStatus(stepIds[i], "complete");
        } else if (i === currentStep) {
          if (pipelineStatus === "paused") {
            store.setStepStatus(stepIds[i], "pending");
          } else if (pipelineStatus === "running") {
            store.setStepStatus(stepIds[i], "running");
          } else if (pipelineStatus === "complete") {
            store.setStepStatus(stepIds[i], "complete");
          } else if (pipelineStatus === "error") {
            store.setStepStatus(stepIds[i], "error");
          }
        }
      }

      const completedStepIds = Object.entries(
        useWorkflowStore.getState().stepStatuses,
      )
        .filter(([, status]) => status === "complete" || status === "pending")
        .map(([stepId]) => stepId);

      for (const stepId of completedStepIds) {
        if (stepId !== "article-writer") {
          fetchStepData(workflowIdRef.current, stepId);
        }
      }

      if (currentStep >= 4) {
        const modelKeys =
          selectedModelKeysRef.current.length > 0
            ? selectedModelKeysRef.current
            : await api.article.models
                .get()
                .then(
                  (r: { data?: { models?: string[] } }) =>
                    (r.data?.models ?? []) as string[],
                )
                .catch(() => [] as string[]);

        if (modelKeys.length > 0) {
          store.initializeModelState(modelKeys);
          step4StatusRef.current =
            currentStep > 4 || pipelineStatus === "complete"
              ? "complete"
              : "running";
          await hydrateModelData(
            workflowIdRef.current,
            modelKeys,
            step4StatusRef.current,
          );
        }
      }
    } finally {
      store.setLoading(false);
    }
  }, [hydrateFromPreview]);

  return {
    step4StatusRef,
    hydrateFromStatus,
    hydrateFromPreview,
    loadPipelineState,
  };
}
