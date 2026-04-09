import { buildStepUpdate } from "@seo-machine/ws/features/article";
import * as Sentry from "@sentry/bun";
import Elysia, { t } from "elysia";

import { MODEL_REGISTRY } from "../../ai/consts";
import { ACTIVE_MODELS } from "./4-article-writer/model";
import { ArticleWS } from "./connections";
import { contextController } from "./context/controller";
import { ArticleRepository } from "./db";
import {
  articleWorkflowMessage,
  articleWorkflowStatus,
  articleWorkflowStep,
} from "./model";
import { PipelineOrchestrator } from "./orchestrator/service";
import { promptController } from "./prompts/controller";
import { ArticleService } from "./service";
import { type ArticleSettings, SettingsRepository } from "./settings";
import { studioController } from "./studio";

// Reject params with characters that could cause Redis key injection
const SAFE_PARAM = /^[a-zA-Z0-9_\-:.]{1,128}$/;

export const articleController = new Elysia({ prefix: "/article" })
  .onBeforeHandle({ as: "scoped" }, ({ params, set }) => {
    if (params && typeof params === "object") {
      for (const [key, value] of Object.entries(params)) {
        if (typeof value === "string" && !SAFE_PARAM.test(value)) {
          set.status = 400;
          return `Invalid parameter: ${key}`;
        }
      }
    }
  })
  // Mount prompt and context controllers
  .use(promptController)
  .use(contextController)
  .use(studioController)

  // List recent article workflows
  .get("/list", async ({ query }) => {
    const limit = Number(query?.limit) || 20;
    const workflows = await ArticleRepository.listRecentWorkflows(limit);
    return { workflows, count: workflows.length };
  })

  // List published articles from Contentful
  .get("/published", async ({ query }) => {
    const { listPublishedArticles } =
      await import("./7-publisher/contentful-client");
    const limit = Number(query?.limit) || 20;
    const articles = await listPublishedArticles(limit);
    return { articles, count: articles.length };
  })

  // Save metadata and create context files
  .post(
    "/metadata/:workflowId",
    async ({ params, body }) => {
      await ArticleRepository.setMetadata(params.workflowId, {
        title: body.title,
        keywords: body.keywords,
        topic: body.topic,
        description: body.description,
        tags: body.tags,
        wordCount: body.wordCount,
        articleStructure: body.articleStructure,
        publishTarget: body.publishTarget,
        keywordTargetId: body.keywordTargetId,
        selectedKeywordTarget: body.selectedKeywordTarget,
        stylePreset: body.stylePreset,
        articleType: body.articleType,
        targetLength: body.targetLength,
        tone: body.tone,
        targetAudience: body.targetAudience,
      });
      return { success: true };
    },
    {
      params: t.Object({
        workflowId: t.String(),
      }),
      body: t.Object({
        title: t.String(),
        keywords: t.String(),
        topic: t.Optional(t.String()),
        description: t.Optional(t.String()),
        tags: t.Optional(t.String()),
        wordCount: t.Optional(
          t.Object({
            min: t.Number(),
            max: t.Number(),
          }),
        ),
        articleStructure: t.Optional(t.String()),
        publishTarget: t.Optional(
          t.Union([
            t.Literal("contentful"),
            t.Literal("google-docs"),
            t.Literal("both"),
            t.Literal("none"),
          ]),
        ),
        keywordTargetId: t.Optional(t.String()),
        selectedKeywordTarget: t.Optional(
          t.Object({
            keyword: t.String(),
            clusterId: t.Optional(t.String()),
            opportunity: t.Optional(t.Number()),
            rationale: t.Optional(t.String()),
            suggestedTitle: t.Optional(t.String()),
          }),
        ),
        stylePreset: t.Optional(t.Literal("default")),
        articleType: t.Optional(t.String()),
        targetLength: t.Optional(t.String()),
        tone: t.Optional(t.String()),
        targetAudience: t.Optional(t.String()),
      }),
    },
  )

  .post(
    "/pipeline",
    async ({ body }) => {
      const pipeline = await PipelineOrchestrator.createPipeline({
        topic: body.topic,
        workflowId: body.workflowId,
        pipelineId: body.pipelineId,
        config: {
          publishTarget: body.publishTarget,
          approvalGates: body.approvalGates,
        },
        metadata: body.metadata,
      });

      return {
        pipelineId: pipeline.pipelineId,
        workflowId: pipeline.workflowId,
        state: pipeline,
      };
    },
    {
      body: t.Object({
        topic: t.String({ minLength: 1 }),
        workflowId: t.String(),
        pipelineId: t.Optional(t.String()),
        publishTarget: t.Optional(
          t.Union([
            t.Literal("contentful"),
            t.Literal("google-docs"),
            t.Literal("both"),
            t.Literal("none"),
          ]),
        ),
        approvalGates: t.Optional(
          t.Array(t.Number({ minimum: 0, maximum: 6 })),
        ),
        metadata: t.Optional(
          t.Object({
            keywords: t.Optional(t.String()),
            topic: t.Optional(t.String()),
            description: t.Optional(t.String()),
            tags: t.Optional(t.String()),
            articleStructure: t.Optional(t.String()),
            articleType: t.Optional(t.String()),
            targetLength: t.Optional(t.String()),
            tone: t.Optional(t.String()),
            targetAudience: t.Optional(t.String()),
            wordCount: t.Optional(
              t.Object({ min: t.Number(), max: t.Number() }),
            ),
          }),
        ),
      }),
    },
  )
  .get("/pipeline/:pipelineId", async ({ params }) => {
    return PipelineOrchestrator.getState(params.pipelineId);
  })
  .post(
    "/pipeline/:pipelineId/approve",
    async ({ params, body }) => {
      const ok = await PipelineOrchestrator.approve(params.pipelineId, body);
      return { success: ok };
    },
    {
      params: t.Object({
        pipelineId: t.String(),
      }),
      body: t.Object({
        step: t.Number(),
        target: t.Optional(
          t.Object({
            keyword: t.String(),
            slug: t.String(),
            suggestedTitle: t.String(),
            searchVolume: t.Union([
              t.Literal("high"),
              t.Literal("medium"),
              t.Literal("low"),
            ]),
            difficulty: t.Union([
              t.Literal("easy"),
              t.Literal("medium"),
              t.Literal("hard"),
            ]),
            intent: t.Union([
              t.Literal("informational"),
              t.Literal("transactional"),
              t.Literal("navigational"),
            ]),
            cluster: t.String(),
            relatedKeywords: t.Array(t.String()),
            contentGaps: t.Array(t.String()),
          }),
        ),
        metadata: t.Optional(t.Record(t.String(), t.Unknown())),
      }),
    },
  )
  .post(
    "/pipeline/:pipelineId/cancel",
    async ({ params }) => {
      return { success: await PipelineOrchestrator.cancel(params.pipelineId) };
    },
    {
      params: t.Object({
        pipelineId: t.String(),
      }),
    },
  )

  // Settings endpoints
  .get(
    "/settings",
    async ({ query }) => {
      const { userId } = query;
      if (!userId) {
        throw new Error("userId is required");
      }
      return SettingsRepository.get(userId);
    },
    {
      query: t.Object({
        userId: t.String({ pattern: "^[a-zA-Z0-9_\\-:.]{1,128}$" }),
      }),
    },
  )
  .put(
    "/settings",
    async ({ query, body }) => {
      const { userId } = query;
      if (!userId) {
        throw new Error("userId is required");
      }
      await SettingsRepository.set(userId, body as ArticleSettings);
      return { success: true };
    },
    {
      query: t.Object({
        userId: t.String({ pattern: "^[a-zA-Z0-9_\\-:.]{1,128}$" }),
      }),
      body: t.Object({
        step4Models: t.Array(t.String()),
      }),
    },
  )
  .get("/connections", () => {
    return ArticleWS.stats();
  })
  .get("/models", () => {
    // Return active models configuration for frontend
    return {
      models: ACTIVE_MODELS.map((key) => ({
        key,
        displayName: MODEL_REGISTRY[key].displayName,
        provider: MODEL_REGISTRY[key].provider,
      })),
    };
  })
  .ws("/workflow", {
    body: articleWorkflowMessage,
    // Accept both legacy format and v1 envelope format
    response: t.Union([
      articleWorkflowStep,
      articleWorkflowStatus,
      // V1 envelope format for streaming events
      t.Object({
        v: t.Literal(1),
        type: t.String(),
        payload: t.Unknown(),
      }),
    ]),
    open(ws) {
      // Store ws data for later use in close handler
      (ws as unknown as { workflowId?: string }).workflowId = undefined;
    },
    close(ws) {
      // Remove from registry on disconnect
      const workflowId = (ws as unknown as { workflowId?: string }).workflowId;
      if (workflowId) {
        ArticleWS.remove(workflowId, ws);
      }
    },
    async message(ws, { workflowId, command, params }) {
      // Store workflowId on ws for cleanup on close
      (ws as unknown as { workflowId?: string }).workflowId = workflowId;

      switch (command) {
        case "connect": {
          ArticleWS.add(workflowId, ws);
          const status = await ArticleRepository.getOrInitStatus(workflowId);
          ws.send(status);
          break;
        }
        case "start": {
          if (ArticleService.isRunning(workflowId)) {
            ws.send({
              v: 1 as const,
              type: "error",
              payload: { message: "Workflow is already running" },
            });
            return;
          }
          ArticleWS.add(workflowId, ws);
          console.log(
            "[WS:start] Received metadata:",
            JSON.stringify(params?.metadata, null, 2),
          );
          try {
            await ArticleService.generateArticle(workflowId, params?.metadata);
          } catch (error) {
            const message = (error as Error).message;
            console.log("Workflow ended:", message);
            if (!message.includes("Workflow cancelled")) {
              Sentry.captureException(error);
              ArticleWS.broadcastEvent(
                workflowId,
                buildStepUpdate(workflowId, "0", "error", message),
              );
            }
          }
          break;
        }
        case "stop": {
          const cancelled = ArticleService.cancelWorkflow(workflowId);
          if (cancelled) {
            ws.send({
              workflowId,
              step: 0,
              status: "cancelled",
              stepName: "",
              message: "Workflow cancelled by user",
            });
          }
          break;
        }
        case "re-run": {
          const stepNum = params?.step;
          const modelKey = params?.modelKey;
          const cascade = params?.cascade ?? false;
          if (stepNum == null) {
            console.error("re-run command missing step param");
            break;
          }
          ArticleWS.add(workflowId, ws);
          try {
            await ArticleService.rerunStep(
              workflowId,
              stepNum,
              modelKey,
              cascade,
            );
          } catch (error) {
            console.error("Re-run step failed:", error);
            ws.send({
              v: 1 as const,
              type: "error",
              payload: {
                message:
                  error instanceof Error ? error.message : "Rerun failed",
              },
            });
          }
          break;
        }
      }
    },
  })
  .get("/status/:workflowId", async ({ params: { workflowId } }) => {
    return ArticleRepository.getOrInitStatus(workflowId);
  })
  .get(
    "/data/:workflowId/step/:step",
    async ({ params: { workflowId, step } }) => {
      const stepNum = Number(step);
      if (Number.isNaN(stepNum)) return null;
      try {
        return ArticleRepository.getStepData(workflowId, stepNum);
      } catch (error) {
        console.error("Failed to get step data:", error);
        return null;
      }
    },
  )
  .get(
    "/data/:workflowId/step/:step/model/:modelKey",
    async ({ params: { workflowId, step, modelKey } }) => {
      const stepNum = Number(step);
      if (Number.isNaN(stepNum)) return null;
      try {
        return ArticleRepository.getModelStepData(
          workflowId,
          stepNum,
          modelKey,
        );
      } catch (error) {
        console.error("Failed to get model step data:", error);
        return null;
      }
    },
  );
