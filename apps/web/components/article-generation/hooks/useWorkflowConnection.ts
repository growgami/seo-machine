"use client";

import {
  isEnvelope,
  type ResearchProgressPayload,
} from "@seo-machine/ws/protocol";
import { useCallback, useEffect, useRef } from "react";

import { api } from "@/lib/eden/client";
import {
  approvePreviewFinalReview,
  approvePreviewKeywordTarget,
  cancelPreviewPipeline,
  getPreviewArticleWorkflow,
  getPreviewPipelineState,
  startPreviewPipeline,
} from "@/lib/preview/article-generation";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import { isStatusMessage, useWorkflowStore } from "@/stores/workflow-store";

import {
  fetchModelData,
  fetchStepData,
  hydrateModelData,
} from "../actions/workflow-actions";
import {
  type KeywordTarget,
  type StepStatus,
  stepIdByNumber,
  workflowSteps,
} from "../types";
import { usePipelineHydration } from "./usePipelineHydration";
import { useWebSocketLifecycle } from "./useWebSocketLifecycle";

export interface WorkflowMetadata {
  title: string;
  keywords: string;
  topic?: string;
  description?: string;
  tags?: string;
  wordCount?: { min: number; max: number };
  articleStructure?: string;
  publishTarget?: "contentful" | "google-docs" | "both" | "none";
  keywordTargetId?: string;
  selectedKeywordTarget?: {
    keyword: string;
    clusterId?: string;
    opportunity?: number;
    rationale?: string;
    suggestedTitle?: string;
  };
  stylePreset?: string;
  userId?: string;
}

// Command types for WebSocket messages
export interface WorkflowCommand {
  workflowId: string;
  command: "connect" | "start" | "stop" | "re-run";
  params?: {
    step?: number;
    modelKey?: string;
    cascade?: boolean;
    metadata?: WorkflowMetadata;
  };
}

interface UseWorkflowConnectionOptions {
  workflowId: string;
  selectedModelKeys?: string[];
  userId?: string;
}

interface UseWorkflowConnectionReturn {
  startWorkflow: (metadata: WorkflowMetadata) => Promise<void>;
  approvePipelineStep: (args: {
    step: number;
    target?: KeywordTarget;
    metadata?: WorkflowMetadata;
  }) => Promise<void>;
  loadPipelineState: () => Promise<void>;
  cancelWorkflow: () => void;
  rerunStep: (stepNumber: number, modelKey?: string, cascade?: boolean) => void;
  reconnect: () => void;
}

/**
 * Hook that bridges WebSocket events to Zustand stores.
 * Handles connection lifecycle, event dispatching, and command sending.
 */
export function useWorkflowConnection({
  workflowId,
  selectedModelKeys = [],
  userId,
}: UseWorkflowConnectionOptions): UseWorkflowConnectionReturn {
  // Track which step is being rerun
  const rerunningStepRef = useRef<{ step: number; cascade: boolean } | null>(
    null,
  );

  // Use refs for values that change but should not recreate callbacks
  const workflowIdRef = useRef(workflowId);
  const selectedModelKeysRef = useRef(selectedModelKeys);
  const userIdRef = useRef(userId);

  // Update refs when props change
  useEffect(() => {
    workflowIdRef.current = workflowId;
  }, [workflowId]);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    const prevKeys = selectedModelKeysRef.current;
    selectedModelKeysRef.current = selectedModelKeys;

    if (selectedModelKeys.length > 0) {
      useWorkflowStore.getState().initializeModelState(selectedModelKeys);

      // Re-hydrate model data if keys changed from empty to populated
      // This handles the race condition on page refresh where settings load after WebSocket connects
      if (prevKeys.length === 0 && step4StatusRef.current) {
        hydrateModelData(
          workflowIdRef.current,
          selectedModelKeys,
          step4StatusRef.current,
        );
      }
    }
  }, [selectedModelKeys]);

  // Reset and initialize workflow ID in store on mount/navigation
  useEffect(() => {
    const store = useWorkflowStore.getState();
    if (store.workflowId !== workflowId) {
      store.reset();
    }
    store.setWorkflowId(workflowId);
  }, [workflowId]);

  const {
    step4StatusRef,
    hydrateFromStatus,
    hydrateFromPreview,
    loadPipelineState,
  } = usePipelineHydration({ workflowIdRef, selectedModelKeysRef, userIdRef });

  // Handle incoming WebSocket events
  const handleEvent = useCallback(
    (data: unknown) => {
      const store = useWorkflowStore.getState();
      const currentWorkflowId = workflowIdRef.current;

      // Handle new protocol envelope format (v1)
      if (isEnvelope(data)) {
        switch (data.type) {
          case "heartbeat":
            return;

          case "step.update": {
            const { stepPath, status, message } = data.payload as {
              stepPath: string;
              status: StepStatus;
              message: string;
            };
            const parts = stepPath.split(".");
            const stepNumber = parseInt(parts[0], 10);
            const modelKey = parts[1];
            const stepId = stepIdByNumber[stepNumber];

            if (!stepId) return;

            if (modelKey) {
              store.setModelStatus(modelKey, status);
              if (status === "complete") {
                fetchModelData(currentWorkflowId, modelKey);
              }
            } else {
              store.setStepStatus(stepId, status);
              store.setStepMessage(stepId, message);

              const stepDef = workflowSteps.find((s) => s.id === stepId);
              store.appendActivity({
                stepId,
                stepName: stepDef?.name ?? stepId,
                status,
                message: message ?? "",
                meta: (data.payload as { meta?: Record<string, unknown> }).meta,
              });

              if (status === "complete" && stepNumber !== 4) {
                fetchStepData(currentWorkflowId, stepId);
              }

              // Clear research progress when Step 2 completes
              if (stepNumber === 2 && status === "complete") {
                store.clearResearchProgress();
              }

              // Handle rerun completion
              if (rerunningStepRef.current) {
                const rerun = rerunningStepRef.current;
                if (rerun.cascade) {
                  if (
                    stepNumber >= 6 &&
                    (status === "complete" || status === "cancelled")
                  ) {
                    store.setWorkflowRunning(false);
                    rerunningStepRef.current = null;
                  } else if (status === "error" || status === "cancelled") {
                    store.setWorkflowRunning(false);
                    rerunningStepRef.current = null;
                  }
                } else {
                  if (
                    stepNumber === rerun.step &&
                    (status === "complete" ||
                      status === "error" ||
                      status === "cancelled")
                  ) {
                    store.setWorkflowRunning(false);
                    rerunningStepRef.current = null;
                  }
                }
              }
            }
            return;
          }

          case "research.progress": {
            const payload = data.payload as ResearchProgressPayload;
            store.setResearchProgress({
              pagesRead: payload.pagesRead,
              pagesConsidered: payload.pagesConsidered,
              currentActivity: payload.currentActivity,
              progressMeter: payload.progressMeter,
            });
            store.appendActivity({
              stepId: "researcher",
              stepName: "Researcher",
              status: "running",
              message:
                payload.currentActivity ??
                `Reading pages (${payload.pagesRead}/${payload.pagesConsidered})`,
            });
            return;
          }
        }
      }

      // Handle full status message (from connect)
      if (isStatusMessage(data)) {
        hydrateFromStatus(data);
        store.setLoading(false);
        return;
      }

      // Handle legacy step update message
      interface StepMessage {
        workflowId: string;
        step: number;
        stepName: string;
        status: StepStatus;
        message: string;
        modelKey?: string;
      }

      const stepMessage = data as StepMessage;

      if (stepMessage.status === "cancelled") {
        store.setWorkflowRunning(false);
        return;
      }

      const stepId = stepIdByNumber[stepMessage.step];
      if (!stepId) return;

      // Handle per-model updates for step 4
      if (stepMessage.step === 4 && stepMessage.modelKey) {
        const modelKey = stepMessage.modelKey;
        store.setModelStatus(modelKey, stepMessage.status);

        if (stepMessage.status === "complete") {
          fetchModelData(currentWorkflowId, modelKey);
        }
        return;
      }

      // Handle per-model updates for step 5 (Assessment)
      if (stepMessage.step === 5 && stepMessage.modelKey) {
        if (stepMessage.status === "complete") {
          fetchStepData(currentWorkflowId, stepId);
        }
        return;
      }

      // Update step status
      store.setStepStatus(stepId, stepMessage.status);
      store.setStepMessage(stepId, stepMessage.message);

      const legacyStepDef = workflowSteps.find((s) => s.id === stepId);
      store.appendActivity({
        stepId,
        stepName: legacyStepDef?.name ?? stepMessage.stepName ?? stepId,
        status: stepMessage.status,
        message: stepMessage.message ?? "",
      });

      if (stepMessage.status === "complete" && stepMessage.step !== 4) {
        fetchStepData(currentWorkflowId, stepId);
      }

      // Handle rerun completion
      if (rerunningStepRef.current) {
        const rerun = rerunningStepRef.current;
        if (rerun.cascade) {
          if (stepMessage.step >= 6 && stepMessage.status === "complete") {
            store.setWorkflowRunning(false);
            rerunningStepRef.current = null;
            return;
          } else if (stepMessage.status === "error") {
            store.setWorkflowRunning(false);
            rerunningStepRef.current = null;
            return;
          }
        } else {
          if (
            stepMessage.step === rerun.step &&
            (stepMessage.status === "complete" ||
              stepMessage.status === "error")
          ) {
            store.setWorkflowRunning(false);
            rerunningStepRef.current = null;
            return;
          }
        }
      }

      // Handle step 4 overall completion — just mark step done, not entire workflow
      if (
        stepMessage.step === 4 &&
        stepMessage.status === "complete" &&
        !stepMessage.modelKey
      ) {
        // Steps 5-7 still need to run; don't mark workflow complete
      }
    },
    [hydrateFromStatus],
  );

  const { send, connect } = useWebSocketLifecycle({
    workflowIdRef,
    onEvent: handleEvent,
  });

  // Start workflow
  const startWorkflow = useCallback(
    async (metadata: WorkflowMetadata) => {
      const store = useWorkflowStore.getState();
      const modelKeys = selectedModelKeysRef.current;

      store.reset();
      store.setWorkflowId(workflowIdRef.current);
      if (modelKeys.length > 0) {
        store.initializeModelState(modelKeys);
      }
      store.clearResearchProgress();
      store.setWorkflowRunning(true);
      store.setLoading(false);

      if (PREVIEW_MODE) {
        if (!userIdRef.current) {
          useWorkflowStore.getState().setLoading(false);
          return;
        }
        const pipeline = startPreviewPipeline(
          workflowIdRef.current,
          userIdRef.current,
          {
            title: metadata.title,
            topic: metadata.topic,
            keywords: metadata.keywords,
            description: metadata.description,
            tags: metadata.tags,
            articleStructure: metadata.articleStructure,
            publishTarget: metadata.publishTarget,
          },
        );
        hydrateFromPreview(pipeline);
        return;
      }

      const topic = metadata.topic || metadata.keywords || metadata.title;
      const response = await api.article.pipeline.post({
        topic,
        workflowId: workflowIdRef.current,
        pipelineId: workflowIdRef.current,
        publishTarget: metadata.publishTarget ?? "contentful",
        metadata,
      });

      const state = response.data?.state;
      if (state?.results && typeof state.results === "object") {
        const keywordResearch = (state.results as Record<string, unknown>)
          .keywordResearch;
        if (keywordResearch) {
          store.setStepData("keyword-research", {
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

      store.setStepStatus("keyword-research", "pending");
      store.setStepMessage(
        "keyword-research",
        "Keyword research complete. Select a target to continue.",
      );
    },
    [hydrateFromPreview],
  );

  const approvePipelineStep = useCallback(
    async ({
      step,
      target,
      metadata,
    }: {
      step: number;
      target?: KeywordTarget;
      metadata?: WorkflowMetadata;
    }) => {
      const store = useWorkflowStore.getState();

      if (PREVIEW_MODE) {
        if (!userIdRef.current) {
          useWorkflowStore.getState().setLoading(false);
          return;
        }

        if (step === 0) {
          if (!target || !metadata) {
            return;
          }
          const pipeline = approvePreviewKeywordTarget(
            workflowIdRef.current,
            userIdRef.current,
            target,
            {
              title: metadata.title,
              topic: metadata.topic,
              keywords: metadata.keywords,
              description: metadata.description,
              tags: metadata.tags,
              articleStructure: metadata.articleStructure,
              selectedKeywordTarget: metadata.selectedKeywordTarget,
            },
            selectedModelKeysRef.current,
          );
          hydrateFromPreview(pipeline);
          return;
        }

        if (step === 6) {
          store.setWorkflowRunning(true);
          const pipeline = approvePreviewFinalReview(
            workflowIdRef.current,
            userIdRef.current,
          );
          hydrateFromPreview(pipeline);
          return;
        }

        return;
      }

      await api.article
        .pipeline({ pipelineId: workflowIdRef.current })
        .approve.post({
          step,
          target,
          metadata,
        });

      if (step === 0) {
        store.setStepStatus("keyword-research", "complete");
        store.setStepMessage(
          "keyword-research",
          "Keyword target approved. Workflow is starting.",
        );
        store.setWorkflowRunning(true);
      }

      if (step === 6) {
        store.setWorkflowRunning(true);
        store.setStepMessage(
          "fact-checker",
          "Final review approved. Publishing draft...",
        );
      }
    },
    [hydrateFromPreview],
  );

  const cancelWorkflow = useCallback(() => {
    if (PREVIEW_MODE) {
      if (userIdRef.current) {
        cancelPreviewPipeline(workflowIdRef.current, userIdRef.current);
        hydrateFromPreview(
          getPreviewPipelineState(workflowIdRef.current, userIdRef.current),
        );
      }
      return;
    }

    void api.article
      .pipeline({ pipelineId: workflowIdRef.current })
      .cancel.post();
    send({
      workflowId: workflowIdRef.current,
      command: "stop",
    });
  }, [hydrateFromPreview, send]);

  const rerunStep = useCallback(
    (stepNumber: number, modelKey?: string, cascade?: boolean) => {
      if (PREVIEW_MODE) {
        if (!userIdRef.current) return;
        const workflow = getPreviewArticleWorkflow(
          workflowIdRef.current,
          userIdRef.current,
        );
        const metadata = workflow.metadata as WorkflowMetadata | null;
        const pipeline = getPreviewPipelineState(
          workflowIdRef.current,
          userIdRef.current,
        );
        if (!pipeline?.selectedTarget || !metadata) return;

        if (stepNumber >= 7) {
          const published = approvePreviewFinalReview(
            workflowIdRef.current,
            userIdRef.current,
          );
          hydrateFromPreview(published);
          return;
        }

        const regenerated = approvePreviewKeywordTarget(
          workflowIdRef.current,
          userIdRef.current,
          pipeline.selectedTarget,
          {
            title: workflow.title,
            topic: metadata.topic,
            keywords: metadata.keywords,
            description: metadata.description,
            tags: metadata.tags,
            articleStructure: metadata.articleStructure,
            selectedKeywordTarget: metadata.selectedKeywordTarget,
          },
          modelKey ? [modelKey] : selectedModelKeysRef.current,
        );
        hydrateFromPreview(regenerated);
        return;
      }

      rerunningStepRef.current = { step: stepNumber, cascade: !!cascade };
      useWorkflowStore.getState().setWorkflowRunning(true);
      send({
        workflowId: workflowIdRef.current,
        command: "re-run",
        params: { step: stepNumber, modelKey, cascade },
      });
    },
    [hydrateFromPreview, send],
  );

  return {
    startWorkflow,
    approvePipelineStep,
    loadPipelineState,
    cancelWorkflow,
    rerunStep,
    reconnect: connect,
  };
}
