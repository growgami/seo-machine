import { ARTICLE_STEPS } from "@seo-machine/ws/features/article";
import type { StepStatus as SharedStepStatus } from "@seo-machine/ws/protocol";

export type StepStatus = "locked" | SharedStepStatus;

export const workflowSteps = ARTICLE_STEPS;

export type WorkflowStepId = (typeof workflowSteps)[number]["id"];

export interface KeywordTarget {
  keyword: string;
  slug: string;
  suggestedTitle: string;
  searchVolume: "high" | "medium" | "low";
  difficulty: "easy" | "medium" | "hard";
  intent: "informational" | "transactional" | "navigational";
  cluster: string;
  relatedKeywords: string[];
  contentGaps: string[];
  opportunity?: number;
}

export const stepIdByNumber: Record<number, WorkflowStepId> =
  Object.fromEntries(workflowSteps.map((s) => [s.step, s.id])) as Record<
    number,
    WorkflowStepId
  >;

export const statusColors: Record<string, string> = {
  "not-started": "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  pending: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  running: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  complete: "bg-green-500/15 text-green-600 dark:text-green-400",
  error: "bg-red-500/15 text-red-600 dark:text-red-400",
  cancelled: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  skipped: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  locked: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
};

export const MODEL_KEYS = [
  "GLM",
  "KIMI",
  "DEEPSEEK",
  "GPT_5_2",
  "GEMINI_3_FLASH",
  "CLAUDE_SONNET",
] as const;
export type ModelKey = (typeof MODEL_KEYS)[number];

export const MODEL_DISPLAY_NAMES: Record<ModelKey, string> = {
  KIMI: "Kimi K2",
  GLM: "GLM 4.7",
  DEEPSEEK: "DeepSeek V3.2",
  GPT_5_2: "GPT-5.2",
  GEMINI_3_FLASH: "Gemini 3 Flash",
  CLAUDE_SONNET: "Claude Sonnet 4.5",
};
