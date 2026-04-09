"use client";

import type { ConnectionState } from "@seo-machine/ws/core";
import { create } from "zustand";

import {
  type StepStatus,
  type WorkflowStepId,
  workflowSteps,
} from "@/components/article-generation/types";

export interface ActivityEntry {
  id: string;
  timestamp: number;
  stepId: string;
  stepName: string;
  status: StepStatus;
  message: string;
  meta?: Record<string, unknown>;
}

// Message types from backend (for hydration)
export interface StepMessage {
  workflowId: string;
  step: number;
  stepName: string;
  status: StepStatus;
  message: string;
  modelKey?: string;
}

export interface StatusMessage {
  workflowId: string;
  currentStep: number;
  status: string;
  steps: StepMessage[];
}

// Research progress (Step 2 - Parallel AI deep research)
export interface ResearchProgress {
  pagesRead: number | null;
  pagesConsidered: number | null;
  currentActivity: string | null; // Full URL or activity message
  progressMeter: number; // 0-100
  recentUrls?: string[]; // Recent URLs being read (max 5), accumulated by store
}

export function isStatusMessage(data: unknown): data is StatusMessage {
  return (
    typeof data === "object" &&
    data !== null &&
    "steps" in data &&
    Array.isArray((data as StatusMessage).steps)
  );
}

// Map step number to step id
const stepIdByNumber: Record<number, WorkflowStepId> = Object.fromEntries(
  workflowSteps.map((s) => [s.step, s.id]),
) as Record<number, WorkflowStepId>;

interface WorkflowState {
  // Workflow identification
  workflowId: string | null;

  // Step state
  stepStatuses: Record<string, StepStatus>;
  stepMessages: Record<string, string>;
  stepData: Record<string, unknown>;

  // Per-model state for step 4 (Article Writer)
  modelStatuses: Record<string, StepStatus>;
  modelData: Record<string, unknown | null>;

  // Research progress (Step 2)
  researchProgress: ResearchProgress | null;

  // Workflow flags
  isWorkflowRunning: boolean;
  isWorkflowComplete: boolean;
  isLoading: boolean;

  // Connection state
  connectionState: ConnectionState;

  // Selected model keys for step 4 completion detection
  selectedModelKeys: string[];

  // Activity log
  activityLog: ActivityEntry[];
}

interface WorkflowActions {
  // Workflow identification
  setWorkflowId: (id: string | null) => void;

  // Step updates
  setStepStatus: (stepId: string, status: StepStatus) => void;
  setStepMessage: (stepId: string, message: string) => void;
  setStepData: (stepId: string, data: unknown) => void;

  // Model updates (step 4)
  setModelStatus: (modelKey: string, status: StepStatus) => void;
  setModelData: (modelKey: string, data: unknown | null) => void;
  initializeModelState: (modelKeys: string[]) => void;

  // Research progress
  setResearchProgress: (progress: ResearchProgress | null) => void;
  clearResearchProgress: () => void;

  // Workflow flags
  setWorkflowRunning: (running: boolean) => void;
  setWorkflowComplete: (complete: boolean) => void;
  setLoading: (loading: boolean) => void;

  // Connection state
  setConnectionState: (state: ConnectionState) => void;

  // Selected models
  setSelectedModelKeys: (keys: string[]) => void;

  // Activity log
  appendActivity: (entry: Omit<ActivityEntry, "id" | "timestamp">) => void;
  clearActivityLog: () => void;

  // Bulk hydration from status message
  hydrateFromStatus: (status: StatusMessage) => void;

  // Reset to initial state
  reset: () => void;
}

type WorkflowStore = WorkflowState & WorkflowActions;

const createInitialStepStatuses = (): Record<string, StepStatus> =>
  Object.fromEntries(
    workflowSteps.map((s) => [s.id, "locked" as StepStatus]),
  ) as Record<string, StepStatus>;

const initialState: WorkflowState = {
  workflowId: null,
  stepStatuses: createInitialStepStatuses(),
  stepMessages: {},
  stepData: {},
  modelStatuses: {},
  modelData: {},
  researchProgress: null,
  isWorkflowRunning: false,
  isWorkflowComplete: false,
  isLoading: true,
  connectionState: "idle",
  selectedModelKeys: [],
  activityLog: [],
};

export const useWorkflowStore = create<WorkflowStore>()((set, _) => ({
  ...initialState,

  // Workflow identification
  setWorkflowId: (id) => set({ workflowId: id }),

  // Step updates
  setStepStatus: (stepId, status) =>
    set((state) => ({
      stepStatuses: { ...state.stepStatuses, [stepId]: status },
    })),

  setStepMessage: (stepId, message) =>
    set((state) => ({
      stepMessages: { ...state.stepMessages, [stepId]: message },
    })),

  setStepData: (stepId, data) =>
    set((state) => ({
      stepData: { ...state.stepData, [stepId]: data },
    })),

  // Model updates (step 4)
  setModelStatus: (modelKey, status) =>
    set((state) => ({
      modelStatuses: { ...state.modelStatuses, [modelKey]: status },
    })),

  setModelData: (modelKey, data) =>
    set((state) => ({
      modelData: { ...state.modelData, [modelKey]: data },
    })),

  initializeModelState: (modelKeys) =>
    set((state) => {
      // Preserve existing statuses and data if they exist
      const newStatuses: Record<string, StepStatus> = {};
      const newData: Record<string, unknown | null> = {};

      for (const key of modelKeys) {
        // Keep existing status if present and not "locked", otherwise default to "pending"
        newStatuses[key] =
          state.modelStatuses[key] !== undefined &&
          state.modelStatuses[key] !== "locked"
            ? state.modelStatuses[key]
            : "pending";

        // Keep existing data if present
        newData[key] = state.modelData[key] ?? null;
      }

      return {
        modelStatuses: newStatuses,
        modelData: newData,
        selectedModelKeys: modelKeys,
      };
    }),

  // Research progress
  setResearchProgress: (progress) =>
    set((state) => {
      if (!progress) return { researchProgress: null };

      // Accumulate URLs if currentActivity is a URL
      const currentUrls = state.researchProgress?.recentUrls ?? [];
      let newUrls = currentUrls;

      if (progress.currentActivity?.startsWith("http")) {
        // Add to front, dedupe, keep max 5
        newUrls = [
          progress.currentActivity,
          ...currentUrls.filter((u) => u !== progress.currentActivity),
        ].slice(0, 5);
      }

      return {
        researchProgress: {
          ...progress,
          recentUrls: newUrls,
        },
      };
    }),
  clearResearchProgress: () => set({ researchProgress: null }),

  // Workflow flags
  setWorkflowRunning: (running) => set({ isWorkflowRunning: running }),
  setWorkflowComplete: (complete) => set({ isWorkflowComplete: complete }),
  setLoading: (loading) => set({ isLoading: loading }),

  // Connection state
  setConnectionState: (state) => set({ connectionState: state }),

  // Selected models
  setSelectedModelKeys: (keys) => set({ selectedModelKeys: keys }),

  // Activity log
  appendActivity: (entry) =>
    set((s) => ({
      activityLog: [
        ...s.activityLog,
        {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
        },
      ].slice(-100),
    })),
  clearActivityLog: () => set({ activityLog: [] }),

  // Bulk hydration from status message
  hydrateFromStatus: (status) => {
    const newStatuses: Record<string, StepStatus> = createInitialStepStatuses();
    const newMessages: Record<string, string> = {};
    const newActivityLog: ActivityEntry[] = [];

    for (const step of status.steps) {
      const stepId = stepIdByNumber[step.step];
      if (stepId) {
        newStatuses[stepId] = step.status;
        newMessages[stepId] = step.message;
        const stepDef = workflowSteps.find((s) => s.id === stepId);
        if (
          step.status === "complete" ||
          step.status === "error" ||
          step.status === "pending"
        ) {
          newActivityLog.push({
            id: `hydrate-${stepId}-${Date.now()}`,
            stepId,
            stepName: stepDef?.name ?? stepId,
            status: step.status,
            message: step.message ?? "",
            timestamp: Date.now(),
          });
        }
      }
    }

    // Determine workflow state from status
    let isRunning = false;
    let isComplete = false;

    if (status.status === "running") {
      isRunning = true;
    } else if (status.status === "complete") {
      isComplete = true;
    }

    set({
      stepStatuses: newStatuses,
      stepMessages: newMessages,
      activityLog: newActivityLog,
      isWorkflowRunning: isRunning,
      isWorkflowComplete: isComplete,
      isLoading: false,
    });
  },

  // Reset to initial state
  reset: () => set(initialState),
}));
