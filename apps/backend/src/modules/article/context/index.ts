import { redis } from "bun";

/**
 * Context file that can be attached to workflow steps.
 * Scope determines which steps the context applies to:
 * - "global": All steps except step 2 (Researcher)
 * - number: Specific step only
 */
export interface ContextFile {
  id: string;
  name: string;
  content: string;
  scope: "global" | number;
  isDefault?: boolean; // System defaults cannot be deleted
}

// Redis key patterns - now include workflowId for per-workflow isolation
const GLOBAL_KEY = (workflowId: string, id: string) =>
  `article:${workflowId}:context:global:${id}`;
const STEP_KEY = (workflowId: string, stepNumber: number, id: string) =>
  `article:${workflowId}:context:step:${stepNumber}:${id}`;
const GLOBAL_INDEX_KEY = (workflowId: string) =>
  `article:${workflowId}:context:index:global`;
const STEP_INDEX_KEY = (workflowId: string, stepNumber: number) =>
  `article:${workflowId}:context:index:step:${stepNumber}`;

// Steps that support context files (excludes step 2 - Researcher)
export const CONTEXT_ENABLED_STEPS = [1, 3, 4, 5, 6] as const;

/** TTL for context keys: 7 days (matches workflow data) */
const CONTEXT_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Repository for managing context files in Redis.
 * All context files are scoped to a specific workflow (workflowId).
 * Supports global (all steps) and step-specific scopes within a workflow.
 */
export const ContextRepository = {
  /**
   * Get all context files for a step (global + step-specific combined)
   */
  async getForStep(
    workflowId: string,
    stepNumber: number,
  ): Promise<ContextFile[]> {
    // Step 2 (Researcher) has no context files
    if (stepNumber === 2) {
      return [];
    }

    const [globalFiles, stepFiles] = await Promise.all([
      this.getGlobal(workflowId),
      this.getStepSpecific(workflowId, stepNumber),
    ]);

    return [...globalFiles, ...stepFiles];
  },

  /**
   * Get all global context files for a workflow
   */
  async getGlobal(workflowId: string): Promise<ContextFile[]> {
    const ids = await this._getIndex(workflowId, "global");
    const files = await Promise.all(
      ids.map((id) => this.get(workflowId, "global", id)),
    );
    return files.filter((f): f is ContextFile => f !== null);
  },

  /**
   * Get step-specific context files only
   */
  async getStepSpecific(
    workflowId: string,
    stepNumber: number,
  ): Promise<ContextFile[]> {
    const ids = await this._getIndex(workflowId, stepNumber);
    const files = await Promise.all(
      ids.map((id) => this.get(workflowId, stepNumber, id)),
    );
    return files.filter((f): f is ContextFile => f !== null);
  },

  /**
   * Get a single context file by scope and id
   */
  async get(
    workflowId: string,
    scope: "global" | number,
    id: string,
  ): Promise<ContextFile | null> {
    const key =
      scope === "global"
        ? GLOBAL_KEY(workflowId, id)
        : STEP_KEY(workflowId, scope, id);
    const data = await redis.get(key);

    if (data) {
      return JSON.parse(data as string) as ContextFile;
    }

    return null;
  },

  /**
   * Save a context file
   */
  async set(workflowId: string, file: ContextFile): Promise<void> {
    const key =
      file.scope === "global"
        ? GLOBAL_KEY(workflowId, file.id)
        : STEP_KEY(workflowId, file.scope, file.id);

    await redis.setex(key, CONTEXT_TTL_SECONDS, JSON.stringify(file));
    await this._addToIndex(workflowId, file.scope, file.id);
  },

  /**
   * Delete a context file
   */
  async delete(
    workflowId: string,
    scope: "global" | number,
    id: string,
  ): Promise<void> {
    const key =
      scope === "global"
        ? GLOBAL_KEY(workflowId, id)
        : STEP_KEY(workflowId, scope, id);
    await redis.del(key);
    await this._removeFromIndex(workflowId, scope, id);
  },

  // --- Private helpers ---

  async _getIndex(
    workflowId: string,
    scope: "global" | number,
  ): Promise<string[]> {
    const key =
      scope === "global"
        ? GLOBAL_INDEX_KEY(workflowId)
        : STEP_INDEX_KEY(workflowId, scope);
    const members = await redis.smembers(key);
    return members ?? [];
  },

  async _addToIndex(
    workflowId: string,
    scope: "global" | number,
    id: string,
  ): Promise<void> {
    const key =
      scope === "global"
        ? GLOBAL_INDEX_KEY(workflowId)
        : STEP_INDEX_KEY(workflowId, scope);

    // SADD is atomic — no read-modify-write race
    await redis.sadd(key, id);
    await redis.expire(key, CONTEXT_TTL_SECONDS);
  },

  async _removeFromIndex(
    workflowId: string,
    scope: "global" | number,
    id: string,
  ): Promise<void> {
    const key =
      scope === "global"
        ? GLOBAL_INDEX_KEY(workflowId)
        : STEP_INDEX_KEY(workflowId, scope);
    await redis.srem(key, id);
  },

  /**
   * Create or update the Article Data context file for Step 1.
   * This file is editable by researchers to experiment with prompts.
   */
  async setArticleData(
    workflowId: string,
    params: {
      title: string;
      description?: string;
      keywords?: string;
      tags?: string;
      articleStructure?: string;
    },
  ): Promise<ContextFile> {
    const markdown = buildArticleDataMarkdown(params);

    const file: ContextFile = {
      id: "article-data",
      name: "Article Data",
      content: markdown,
      scope: 1, // Step 1 specific
      isDefault: false, // Allow editing
    };

    await this.set(workflowId, file);
    return file;
  },

  /**
   * Get the Article Data context file for Step 1
   */
  async getArticleData(workflowId: string): Promise<ContextFile | null> {
    return this.get(workflowId, 1, "article-data");
  },
};

/**
 * Build article metadata as markdown for LLM context.
 * This format is visible and editable in the Context Files modal.
 */
export function buildArticleDataMarkdown(params: {
  title: string;
  description?: string;
  keywords?: string;
  tags?: string;
  articleStructure?: string;
}): string {
  const lines: string[] = [];

  lines.push(`# Article Metadata`);
  lines.push(``);
  lines.push(`**Title:** ${params.title}`);

  if (params.description) {
    lines.push(``);
    lines.push(`**Description:** ${params.description}`);
  }

  if (params.keywords) {
    lines.push(``);
    lines.push(`**Keywords:** ${params.keywords}`);
  }

  if (params.tags) {
    lines.push(``);
    lines.push(`**Tags:** ${params.tags}`);
  }

  if (params.articleStructure) {
    lines.push(``);
    lines.push(`## Target Structure`);
    lines.push(``);
    lines.push(params.articleStructure);
  }

  return lines.join("\n");
}
