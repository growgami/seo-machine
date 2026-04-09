// ClickUp integration controller — Elysia routes for managing the ClickUp→Pipeline bridge

import Elysia, { t } from "elysia";
import { env } from "../../env";
import { ClickUpClient } from "./client";
import { ClickUpBridge } from "./bridge";
import { parseKeywordBrief } from "./parser";
import type { ClickUpBridgeConfig } from "./types";

function getBridgeConfig(): ClickUpBridgeConfig {
  if (!env.CLICKUP_API_KEY) {
    throw new Error("CLICKUP_API_KEY not configured");
  }
  return {
    apiKey: env.CLICKUP_API_KEY,
    listId: env.CLICKUP_LIST_ID,
    pollIntervalMs: env.CLICKUP_POLL_INTERVAL_MS,
    autoApprove: env.CLICKUP_AUTO_APPROVE === "true",
    publishTarget:
      (env.CLICKUP_PUBLISH_TARGET as ClickUpBridgeConfig["publishTarget"]) ||
      "contentful",
  };
}

export const clickupController = new Elysia({ prefix: "/clickup" })
  // Status / health
  .get("/status", () => ({
    enabled: !!env.CLICKUP_API_KEY,
    polling: ClickUpBridge.isPolling(),
    activeTasks: ClickUpBridge.activeTasks(),
    activeCount: ClickUpBridge.activeCount(),
    config: env.CLICKUP_API_KEY
      ? {
          listId: env.CLICKUP_LIST_ID,
          pollIntervalMs: env.CLICKUP_POLL_INTERVAL_MS,
          autoApprove: env.CLICKUP_AUTO_APPROVE,
          publishTarget: env.CLICKUP_PUBLISH_TARGET || "contentful",
        }
      : null,
  }))

  // Start polling
  .post("/polling/start", () => {
    const config = getBridgeConfig();
    ClickUpBridge.startPolling(config);
    return { success: true, message: "Polling started" };
  })

  // Stop polling
  .post("/polling/stop", () => {
    ClickUpBridge.stopPolling();
    return { success: true, message: "Polling stopped" };
  })

  // Manually ingest a specific task
  .post(
    "/ingest/:taskId",
    async ({ params }) => {
      const config = getBridgeConfig();
      const { workflowId, brief } = await ClickUpBridge.ingestTask(
        params.taskId,
        config,
      );
      return {
        success: true,
        workflowId,
        brief: {
          title: brief.title,
          slug: brief.slug,
          targetKeyword: brief.targetKeyword,
          wordCount: brief.targetWordCount,
        },
      };
    },
    {
      params: t.Object({ taskId: t.String() }),
    },
  )

  // Preview parsed brief without ingesting
  .get(
    "/preview/:taskId",
    async ({ params }) => {
      const config = getBridgeConfig();
      const client = new ClickUpClient(config.apiKey);
      const task = await client.getTask(params.taskId);
      const brief = parseKeywordBrief(task);
      return {
        task: { id: task.id, name: task.name, status: task.status },
        brief,
      };
    },
    {
      params: t.Object({ taskId: t.String() }),
    },
  )

  // List ingestible tasks (writer needed)
  .get("/tasks", async () => {
    const config = getBridgeConfig();
    const client = new ClickUpClient(config.apiKey);
    const tasks = await client.getListTasks(config.listId, {
      statuses: ["writer needed"],
      limit: 20,
    });
    return {
      count: tasks.length,
      tasks: tasks.map((t) => ({
        id: t.id,
        name: t.name,
        status: t.status.status,
        tags: t.tags.map((tg) => tg.name),
        url: t.url,
      })),
    };
  });
