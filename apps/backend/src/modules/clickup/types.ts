// ClickUp API types for the content production workspace

export interface ClickUpTask {
  id: string;
  name: string;
  text_content: string;
  status: { status: string; color: string; type: string };
  tags: Array<{ name: string }>;
  list: { id: string; name: string };
  space: { id: string };
  url: string;
  date_created: string;
  date_updated: string;
  assignees: Array<{ id: number; username: string; email: string }>;
  custom_fields: Array<{
    id: string;
    name: string;
    value: unknown;
  }>;
}

export interface ClickUpTaskListResponse {
  tasks: ClickUpTask[];
}

/** Parsed keyword brief extracted from a ClickUp task description */
export interface KeywordBrief {
  clickupTaskId: string;
  clickupTaskUrl: string;

  // Article identity
  title: string; // from task name (stripped of [XXX] prefix)
  articleNumber: number | null; // extracted from [XXX] prefix
  slug: string;
  targetKeyword: string;

  // Content spec
  targetWordCount: { min: number; max: number };
  searchIntent: "informational" | "transactional" | "navigational";
  topic: string;
  targetAudience: string;
  articleStructure: string; // full H1/H2/H3 outline

  // SEO
  metaTitle: string;
  metaDescription: string;

  // Brand / style
  brandContext: string; // "About Brand" section
  writingStyle: string;
  cta: string;
  internalLinksOut: Array<{ url: string; anchor: string }>;
  notes: string;

  // Competing articles
  competingArticles: string;
}

/** Status mapping between ClickUp and the pipeline */
export const CLICKUP_STATUS_MAP = {
  // ClickUp status → pipeline action
  "writer needed": "ready_for_pipeline",
  "in writing": "pipeline_running",
  "in review": "pipeline_review",
  "adding media": "pipeline_media",
  publishing: "pipeline_publish",
  Closed: "done",
} as const;

/** ClickUp statuses that should trigger pipeline ingestion */
export const INGESTIBLE_STATUSES = ["writer needed"] as const;

export interface ClickUpBridgeConfig {
  apiKey: string;
  listId: string;
  pollIntervalMs: number;
  autoApprove: boolean; // skip keyword selection approval gate
  publishTarget: "contentful" | "google-docs" | "both" | "none";
}
