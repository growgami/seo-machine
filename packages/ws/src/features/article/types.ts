import type { StepStatus, WorkflowStatus } from "../../protocol/events";

// ─── Workflow Metadata ──────────────────────────────────

/**
 * Article workflow metadata.
 */
export interface ArticleWorkflowMetadata {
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
  stylePreset?: "default";
}

// ─── Step Definitions ───────────────────────────────────

/**
 * Article workflow step definition.
 */
export interface ArticleStepDefinition {
  id: string;
  name: string;
  step: number;
  description: string;
}

/**
 * Canonical step definitions for article workflow.
 * Source of truth for both backend and frontend.
 */
export const ARTICLE_STEPS: readonly ArticleStepDefinition[] = [
  {
    id: "keyword-research",
    step: 0,
    name: "Keyword Research",
    description: "Analyzing keywords and competition.",
  },
  {
    id: "planner",
    step: 1,
    name: "Planner",
    description: "Generating research focus for article.",
  },
  {
    id: "researcher",
    step: 2,
    name: "Researcher",
    description: "Researching and generating report.",
  },
  {
    id: "writing-planner",
    step: 3,
    name: "Writing Planner",
    description: "Writing outline for article.",
  },
  {
    id: "article-writer",
    step: 4,
    name: "Article Writer",
    description: "Writing article sections.",
  },
  {
    id: "article-assessment",
    step: 5,
    name: "Article Assessment",
    description: "Evaluating articles with weighted rubric scoring system.",
  },
  {
    id: "fact-checker",
    step: 6,
    name: "Fact Checker",
    description: "Verifying factual accuracy with web research.",
  },
  {
    id: "publisher",
    step: 7,
    name: "Publisher",
    description: "Creating draft in Contentful and/or Google Docs.",
  },
] as const;

/**
 * Map step number to step ID.
 */
export const STEP_ID_BY_NUMBER: Record<number, string> = Object.fromEntries(
  ARTICLE_STEPS.map((s) => [s.step, s.id]),
);

/**
 * Map step ID to step number.
 */
export const STEP_NUMBER_BY_ID: Record<string, number> = Object.fromEntries(
  ARTICLE_STEPS.map((s) => [s.id, s.step]),
);

// ─── Step State ─────────────────────────────────────────

/**
 * Runtime state for a single step.
 */
export interface ArticleStepState {
  stepPath: string;
  status: StepStatus;
  message: string;
  progress?: number;
  meta?: Record<string, unknown>;
}

// ─── Workflow State ─────────────────────────────────────

/**
 * Full workflow state snapshot.
 * Sent on connect and after major state changes.
 */
export interface ArticleWorkflowState {
  workflowId: string;
  status: WorkflowStatus;
  metadata?: ArticleWorkflowMetadata;
  /** Flat map of stepPath → state for all steps */
  steps: Record<string, ArticleStepState>;
}

// ─── Status Colors (UI) ─────────────────────────────────

/**
 * Status badge color mapping for UI.
 */
export const STATUS_COLORS: Record<StepStatus, string> = {
  pending: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  running: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  complete: "bg-green-500/15 text-green-600 dark:text-green-400",
  error: "bg-red-500/15 text-red-600 dark:text-red-400",
  cancelled: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  skipped: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
};
