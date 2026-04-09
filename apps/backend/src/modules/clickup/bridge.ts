// ClickUp → Article Pipeline bridge
// Polls ClickUp for "writer needed" tasks, feeds them into the pipeline,
// and updates ClickUp status as the pipeline progresses.

import { ClickUpClient } from "./client";
import { parseKeywordBrief } from "./parser";
import type { KeywordBrief, ClickUpBridgeConfig } from "./types";
import { INGESTIBLE_STATUSES } from "./types";
import { PipelineOrchestrator } from "../article/orchestrator/service";
import type { WorkflowMetadataDto } from "../article/db";
import { ContextRepository } from "../article/context";

/** Track which tasks are already being processed */
const activeTasks = new Set<string>();

/** Timer ref for polling */
let pollTimer: ReturnType<typeof setInterval> | null = null;

export const ClickUpBridge = {
  /** Start polling ClickUp for ingestible tasks */
  startPolling(config: ClickUpBridgeConfig) {
    if (pollTimer) {
      console.warn("[ClickUp] Polling already running, stopping first");
      this.stopPolling();
    }

    console.log(
      `[ClickUp] Starting poll (list=${config.listId}, interval=${config.pollIntervalMs}ms)`,
    );

    // Run immediately, then on interval
    pollOnce(config).catch((e) =>
      console.error("[ClickUp] Initial poll failed:", e),
    );

    pollTimer = setInterval(() => {
      pollOnce(config).catch((e) =>
        console.error("[ClickUp] Poll cycle failed:", e),
      );
    }, config.pollIntervalMs);
  },

  stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
      console.log("[ClickUp] Polling stopped");
    }
  },

  isPolling: () => pollTimer !== null,

  /** Manually ingest a single ClickUp task into the pipeline */
  async ingestTask(
    taskId: string,
    config: ClickUpBridgeConfig,
  ): Promise<{ workflowId: string; brief: KeywordBrief }> {
    if (activeTasks.has(taskId)) {
      throw new Error(`Task ${taskId} is already being processed`);
    }

    // Add immediately before any async gap to prevent concurrent ingestion
    activeTasks.add(taskId);

    try {
      const client = new ClickUpClient(config.apiKey);
      const task = await client.getTask(taskId);
      const brief = parseKeywordBrief(task);

      const workflowId = `clickup-${task.id}-${Date.now()}`;

      // Fire-and-forget — runPipeline manages activeTasks cleanup via brief.clickupTaskId
      runPipeline(brief, workflowId, config).catch((e) => {
        console.error(`[ClickUp] Pipeline failed for ${task.id}:`, e);
      });

      return { workflowId, brief };
    } catch (e) {
      activeTasks.delete(taskId);
      throw e;
    }
  },

  /** Get active task count */
  activeCount: () => activeTasks.size,
  activeTasks: () => [...activeTasks],
};

async function pollOnce(config: ClickUpBridgeConfig): Promise<void> {
  const client = new ClickUpClient(config.apiKey);

  const tasks = await client.getListTasks(config.listId, {
    statuses: [...INGESTIBLE_STATUSES],
    limit: 10,
  });

  console.log(`[ClickUp] Found ${tasks.length} ingestible tasks`);

  for (const task of tasks) {
    if (activeTasks.has(task.id)) {
      console.log(`[ClickUp] Skipping ${task.id} — already active`);
      continue;
    }

    const brief = parseKeywordBrief(task);
    const workflowId = `clickup-${task.id}-${Date.now()}`;

    console.log(
      `[ClickUp] Ingesting: "${brief.title}" (${task.id}) → workflow ${workflowId}`,
    );

    // Update ClickUp status to "in writing" — skip task if this fails
    // to prevent re-ingestion on next poll cycle
    try {
      await client.updateTaskStatus(task.id, "in writing");
    } catch (e) {
      console.error(
        `[ClickUp] Failed to update status for ${task.id}, skipping:`,
        e,
      );
      continue;
    }

    // Fire-and-forget the pipeline
    runPipeline(brief, workflowId, config).catch((e) => {
      console.error(`[ClickUp] Pipeline failed for ${task.id}:`, e);
      // Try to add error comment to ClickUp
      client
        .addComment(
          task.id,
          `Pipeline error: ${e instanceof Error ? e.message : String(e)}`,
        )
        .catch(() => {});
    });
  }
}

async function runPipeline(
  brief: KeywordBrief,
  workflowId: string,
  config: ClickUpBridgeConfig,
): Promise<void> {
  activeTasks.add(brief.clickupTaskId);

  try {
    // Inject the brand context and writing guidelines as pipeline context
    await injectBriefContext(brief, workflowId);

    // Build metadata from the keyword brief
    const metadata: Partial<WorkflowMetadataDto> = {
      title: brief.metaTitle || brief.title,
      topic: brief.topic,
      keywords: brief.targetKeyword,
      description: brief.metaDescription,
      wordCount: brief.targetWordCount,
      articleStructure: brief.articleStructure,
      publishTarget: config.publishTarget,
      keywordTargetId: brief.slug,
      targetAudience: brief.targetAudience,
    };

    // Create the pipeline (runs keyword research)
    const pipeline = await PipelineOrchestrator.createPipeline({
      topic: brief.targetKeyword || brief.title,
      workflowId,
      config: {
        publishTarget: config.publishTarget,
        // If autoApprove, skip all approval gates — fully autonomous
        approvalGates: config.autoApprove ? [] : [6],
      },
      metadata: metadata as WorkflowMetadataDto,
    });

    if (config.autoApprove) {
      // Auto-approve keyword selection with a synthetic target
      // derived from the brief (we already know what keyword to target)
      await PipelineOrchestrator.approve(pipeline.pipelineId, {
        step: 0,
        target: {
          keyword: brief.targetKeyword,
          slug: brief.slug,
          suggestedTitle: brief.title,
          searchVolume: "medium" as const,
          difficulty: "medium" as const,
          intent: brief.searchIntent,
          cluster: brief.topic || "general",
          relatedKeywords: [],
          contentGaps: [],
        },
        metadata: metadata as WorkflowMetadataDto,
      });
    }

    // Monitor pipeline completion (poll Redis state)
    await monitorPipeline(
      pipeline.pipelineId,
      brief.clickupTaskId,
      config.apiKey,
    );
  } finally {
    activeTasks.delete(brief.clickupTaskId);
  }
}

async function injectBriefContext(
  brief: KeywordBrief,
  workflowId: string,
): Promise<void> {
  // Brand voice context
  if (brief.brandContext) {
    await ContextRepository.set(workflowId, {
      id: "clickup-brand",
      name: "Brand Context (from ClickUp)",
      content: brief.brandContext,
      scope: "global",
      isDefault: true,
    });
  }

  // Writing guidelines
  const guidelines: string[] = [];
  if (brief.writingStyle)
    guidelines.push(`Writing Style: ${brief.writingStyle}`);
  if (brief.targetAudience)
    guidelines.push(`Target Audience: ${brief.targetAudience}`);
  if (brief.cta) guidelines.push(`CTA: ${brief.cta}`);
  if (brief.notes) guidelines.push(`Notes: ${brief.notes}`);
  if (brief.internalLinksOut.length > 0) {
    guidelines.push(
      `Internal Links:\n${brief.internalLinksOut.map((l) => `- ${l.anchor}: ${l.url}`).join("\n")}`,
    );
  }

  if (guidelines.length > 0) {
    await ContextRepository.set(workflowId, {
      id: "clickup-guidelines",
      name: "Writing Guidelines (from ClickUp)",
      content: guidelines.join("\n\n"),
      scope: "global",
      isDefault: true,
    });
  }

  // Article structure as writing plan context
  if (brief.articleStructure) {
    await ContextRepository.set(workflowId, {
      id: "clickup-structure",
      name: "Article Structure (from ClickUp)",
      content: brief.articleStructure,
      scope: 3, // step 3 = writing plan
      isDefault: true,
    });
  }
}

async function monitorPipeline(
  pipelineId: string,
  clickupTaskId: string,
  apiKey: string,
): Promise<void> {
  const client = new ClickUpClient(apiKey);
  const maxWaitMs = 30 * 60 * 1000; // 30 min max
  const pollMs = 15_000; // check every 15s
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    await new Promise((r) => setTimeout(r, pollMs));

    const state = await PipelineOrchestrator.getState(pipelineId);
    if (!state) break;

    switch (state.status) {
      case "complete":
        await client
          .updateTaskStatus(clickupTaskId, "publishing")
          .catch(() => {});
        await client
          .addComment(
            clickupTaskId,
            `Article pipeline complete. Published as draft to Contentful.\nWorkflow: ${state.workflowId}`,
          )
          .catch(() => {});
        return;

      case "error":
        await client.updateTaskStatus(clickupTaskId, "error").catch(() => {});
        await client
          .addComment(
            clickupTaskId,
            `Pipeline error: ${state.results?.error ?? "Unknown error"}\nWorkflow: ${state.workflowId}`,
          )
          .catch(() => {});
        return;

      case "cancelled":
        await client
          .addComment(clickupTaskId, `Pipeline cancelled: ${state.workflowId}`)
          .catch(() => {});
        return;

      case "paused":
        // Pipeline waiting for approval — don't update ClickUp yet
        break;

      case "running":
        // Still running — update ClickUp if step progressed
        if (state.currentStep >= 4) {
          await client
            .updateTaskStatus(clickupTaskId, "in writing")
            .catch(() => {});
        }
        break;
    }
  }

  // Timeout — add comment
  await client
    .addComment(
      clickupTaskId,
      `Pipeline monitoring timed out after ${maxWaitMs / 60000}min. Check manually: ${pipelineId}`,
    )
    .catch(() => {});
}
