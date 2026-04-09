import type { NanoclawEnv } from "./env";
import type { BackendClient } from "./backend-client";
import { cors } from "@elysiajs/cors";
import * as Sentry from "@sentry/bun";
import { Elysia, t } from "elysia";

import { env as defaultEnv } from "./env";
import { backendClient as defaultBackendClient, BackendClientError } from "./backend-client";
import { verifySignature } from "./verify-signature";
import {
  createHash,
  timingSafeEqual as cryptoTimingSafeEqual,
  randomUUID,
} from "node:crypto";

type Logger = Pick<typeof console, "error" | "info" | "warn">;

interface CreateNanoclawAppOptions {
  env?: NanoclawEnv;
  backend?: BackendClient;
  logger?: Logger;
}

interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: Record<string, unknown>;
  };
}

function createApiError(
  set: {
    status?: number | string;
    headers: Record<string, string | number | undefined>;
  },
  requestId: string,
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
): ApiErrorBody {
  set.status = status;
  set.headers["x-request-id"] = requestId;

  return {
    error: {
      code,
      message,
      requestId,
      ...(details ? { details } : {}),
    },
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return cryptoTimingSafeEqual(ha, hb);
}

function getRequestIdFromRequest(request: Request): string {
  return request.headers.get("x-request-id") ?? randomUUID();
}

function normalizeUpstreamErrorStatus(error: BackendClientError): number {
  if (error.code === "upstream_timeout") return 504;
  if (error.code === "upstream_network_error") return 503;
  return 502;
}

function sanitizeUpstreamBody(value?: string): string | undefined {
  if (!value) return undefined;
  return value.replace(/\s+/g, " ").trim().slice(0, 300);
}

export function createNanoclawApp(options: CreateNanoclawAppOptions = {}) {
  const env = options.env ?? defaultEnv;
  const backend = options.backend ?? defaultBackendClient;
  const logger = options.logger ?? console;

  Sentry.init({
    dsn: env.SENTRY_DSN || undefined,
    environment: env.NODE_ENV,
    enabled: !!env.SENTRY_DSN,
    tracesSampleRate: 0.1,
  });

  const publicPaths = new Set(["/health", "/capabilities", "/intelligence"]);

  const auth = new Elysia({ name: "nanoclaw-auth" }).onBeforeHandle(
    { as: "global" },
    ({ headers, path, request, set }) => {
      if (publicPaths.has(path)) return;

      const requestId = getRequestIdFromRequest(request);
      set.headers["x-request-id"] = requestId;

      if (!env.NANOCLAW_API_KEY) {
        if (env.NODE_ENV === "production") {
          return createApiError(
            set,
            requestId,
            503,
            "service_misconfigured",
            "Nanoclaw authentication is not configured",
          );
        }
        return;
      }

      const key = headers.authorization?.startsWith("Bearer ")
        ? headers.authorization.slice(7)
        : headers["x-api-key"];

      if (!key || !timingSafeEqual(key, env.NANOCLAW_API_KEY)) {
        return createApiError(
          set,
          requestId,
          401,
          "unauthorized",
          "A valid Nanoclaw API key is required",
        );
      }
    },
  );

  return new Elysia()
    .use(
      cors({
        origin: env.CORS_ORIGINS
          ? env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
          : env.NODE_ENV === "production"
            ? false
            : true,
      }),
    )
    .use(auth)
    .onError(({ code, error, set, request, path }) => {
      const requestId = getRequestIdFromRequest(request);

      if (error instanceof BackendClientError) {
        logger.error("[nanoclaw] upstream request failed", {
          requestId,
          path,
          method: error.method,
          upstreamPath: error.path,
          upstreamStatus: error.upstreamStatus,
          code: error.code,
        });

        return createApiError(
          set,
          requestId,
          normalizeUpstreamErrorStatus(error),
          error.code,
          "Backend backend request failed",
          env.NODE_ENV !== "production"
            ? {
                method: error.method,
                path: error.path,
                ...(error.upstreamStatus
                  ? { upstreamStatus: error.upstreamStatus }
                  : {}),
                ...(sanitizeUpstreamBody(error.upstreamBody)
                  ? { upstreamBody: sanitizeUpstreamBody(error.upstreamBody) }
                  : {}),
              }
            : undefined,
        );
      }

      if (code === "VALIDATION") {
        return createApiError(
          set,
          requestId,
          400,
          "validation_error",
          "Request validation failed",
        );
      }

      logger.error("[nanoclaw] unhandled route error", {
        requestId,
        path,
        code,
        error: error instanceof Error ? error.message : String(error),
      });

      return createApiError(
        set,
        requestId,
        Number(set.status) >= 400 ? Number(set.status) : 500,
        "internal_error",
        env.NODE_ENV !== "production"
          ? error instanceof Error
            ? error.message
            : "Unexpected error"
          : "Internal server error",
      );
    })

    .get("/health", async ({ request, set }) => {
      const requestId = getRequestIdFromRequest(request);
      set.headers["x-request-id"] = requestId;
      let backendStatus: "ok" | "error" = "error";
      try {
        const health = await backend.health();
        backendStatus = health?.status === "ok" ? "ok" : "error";
      } catch {
        backendStatus = "error";
      }

      return {
        status: backendStatus === "ok" ? "ok" : "degraded",
        backend: {
          status: backendStatus,
        },
        version: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
        uptime: Math.floor(process.uptime()),
        requestId,
      };
    })

    .get("/capabilities", () => ({
      service: "nanoclaw",
      contractVersion: 1,
      description:
        "Intelligent API gateway for the SEO Machine article generation platform. " +
        "Provides bot-friendly endpoints for article creation, pipeline management, content editing, and publishing.",
      capabilities: [
        {
          name: "generate",
          method: "POST",
          path: "/generate",
          description:
            "Create a workflow and optionally auto-start the full article generation pipeline.",
          params: {
            topic: "string (required) — article topic/title",
            keywords: "string — comma-separated keywords",
            description: "string — brief article description",
            articleType:
              "string — type of article (guide, explainer, comparison, etc.)",
            targetLength: "string — short/medium/long",
            tone: "string — professional/conversational/technical",
            targetAudience: "string — who is this for",
            publishTarget:
              "contentful|google-docs|both|none — where to publish (default: none)",
            autoApprove:
              "boolean — when true, auto-selects the top keyword target and runs the full pipeline without manual approvals",
          },
        },
        {
          name: "status",
          method: "GET",
          path: "/status/:id",
          description:
            "Get current workflow status. Returns the persisted backend workflow state.",
        },
        {
          name: "content",
          method: "GET",
          path: "/content/:id",
          description:
            "Get the generated article content, images, SEO metadata, fact-check results, and step outputs.",
        },
        {
          name: "publish",
          method: "POST",
          path: "/publish/:id",
          description:
            "Publish a completed article to Contentful in draft or live mode.",
          params: {
            mode: "draft|live (default: draft)",
          },
        },
      ],
      auth: {
        type: "bearer",
        header: "Authorization: Bearer <NANOCLAW_API_KEY>",
        alternateHeader: "x-api-key: <NANOCLAW_API_KEY>",
      },
    }))

    .post(
      "/generate",
      async ({ body, request, set }) => {
        const requestId = getRequestIdFromRequest(request);
        set.headers["x-request-id"] = requestId;
        const workflowId = `ncl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const autoApprove = body.autoApprove ?? true;
        const approvalGates = autoApprove ? [] : [0, 6];

        await backend.saveMetadata(workflowId, {
          title: body.topic,
          keywords: body.keywords ?? body.topic,
          topic: body.topic,
          description: body.description,
          articleType: body.articleType,
          targetLength: body.targetLength,
          tone: body.tone,
          targetAudience: body.targetAudience,
        });

        const pipeline = await backend.createPipeline({
          topic: body.topic,
          workflowId,
          publishTarget: body.publishTarget ?? "none",
          approvalGates,
          metadata: {
            keywords: body.keywords ?? body.topic,
            topic: body.topic,
            description: body.description,
            articleType: body.articleType,
            targetLength: body.targetLength,
            tone: body.tone,
            targetAudience: body.targetAudience,
          },
        });

        if (autoApprove) {
          const approval = await backend.approvePipelineStep(
            pipeline.pipelineId,
            0,
          );
          if (!approval.success) {
            throw new Error(
              "Pipeline was created but could not be auto-started",
            );
          }
        }

        logger.info("[nanoclaw] workflow created", {
          requestId,
          workflowId,
          pipelineId: pipeline.pipelineId,
          autoApprove,
        });

        return {
          workflowId,
          pipelineId: pipeline.pipelineId,
          status: autoApprove ? "started" : "awaiting_approval",
          approvalRequired: !autoApprove,
          message: autoApprove
            ? `Article generation started for "${body.topic}".`
            : `Workflow created for "${body.topic}". Approve step 0 to continue.`,
          links: {
            status: `/status/${workflowId}`,
            pipeline: `/status/pipeline/${pipeline.pipelineId}`,
            content: `/content/${workflowId}`,
            ...(autoApprove
              ? {}
              : { approve: `/approve/${pipeline.pipelineId}` }),
          },
        };
      },
      {
        body: t.Object({
          topic: t.String({ minLength: 1 }),
          keywords: t.Optional(t.String()),
          description: t.Optional(t.String()),
          articleType: t.Optional(t.String()),
          targetLength: t.Optional(t.String()),
          tone: t.Optional(t.String()),
          targetAudience: t.Optional(t.String()),
          publishTarget: t.Optional(
            t.Union([
              t.Literal("contentful"),
              t.Literal("google-docs"),
              t.Literal("both"),
              t.Literal("none"),
            ]),
          ),
          autoApprove: t.Optional(t.Boolean()),
        }),
      },
    )

    .get("/status/:id", async ({ params }) => {
      const workflowStatus = await backend.getWorkflowStatus(params.id);
      return {
        workflowId: params.id,
        workflow: workflowStatus,
      };
    })

    .get("/status/pipeline/:pipelineId", async ({ params }) => {
      const state = await backend.getPipelineState(params.pipelineId);
      return {
        pipelineId: params.pipelineId,
        pipeline: state,
      };
    })

    .get("/content/:id", async ({ params }) => {
      const [content, seo, images, snapshot] = await Promise.all([
        backend.getContent(params.id).catch(() => ({ data: null })),
        backend.getSeo(params.id).catch(() => ({ data: null })),
        backend.getImages(params.id).catch(() => ({ data: [] })),
        backend.getSnapshot(params.id).catch(() => ({ data: null })),
      ]);

      const stepResults = await Promise.allSettled(
        Array.from({ length: 8 }, (_, index) =>
          backend.getStepData(params.id, index),
        ),
      );
      const steps: Record<string, unknown> = {};
      for (let index = 0; index < stepResults.length; index++) {
        const result = stepResults[index];
        if (result.status === "fulfilled" && result.value) {
          steps[`step${index}`] = result.value;
        }
      }

      return {
        workflowId: params.id,
        content: content.data,
        seo: seo.data,
        images: images.data,
        snapshot: snapshot.data,
        steps,
      };
    })

    .get("/content/:id/step/:step", async ({ params, request, set }) => {
      const requestId = getRequestIdFromRequest(request);
      set.headers["x-request-id"] = requestId;
      const stepNum = Number(params.step);
      if (!Number.isInteger(stepNum) || stepNum < 0 || stepNum > 7) {
        return createApiError(
          set,
          requestId,
          400,
          "invalid_step",
          "Step must be an integer between 0 and 7",
        );
      }

      const data = await backend.getStepData(params.id, stepNum);
      return { workflowId: params.id, step: stepNum, data };
    })

    .post(
      "/publish/:id",
      async ({ params, body }) => {
        const [contentRes, seoRes, imagesRes] = await Promise.all([
          backend.getContent(params.id).catch(() => null),
          backend.getSeo(params.id).catch(() => null),
          backend.getImages(params.id).catch(() => ({ data: [] })),
        ]);

        const content = (contentRes?.data ?? null) as {
          content?: string;
          title?: string;
        } | null;
        const seo = (seoRes?.data ?? null) as {
          title?: string;
          metaDescription?: string;
          slug?: string;
          topicId?: string;
          keyTakeaways?: string[];
        } | null;

        if (!content?.content) {
          throw new Error(
            "No article content found. Generate an article first with POST /generate.",
          );
        }
        if (!seo?.title || !seo?.slug || !seo?.topicId) {
          throw new Error(
            "Missing SEO metadata (title, slug, topicId). Complete the article pipeline first.",
          );
        }

        const result = await backend.publish(params.id, {
          content: content.content,
          seo: {
            title: seo.title,
            metaDescription: seo.metaDescription ?? "",
            slug: seo.slug,
            topicId: seo.topicId,
            keyTakeaways: seo.keyTakeaways,
          },
          images: imagesRes.data,
          publishMode: body?.mode ?? "draft",
        });

        return {
          workflowId: params.id,
          published: true,
          mode: body?.mode ?? "draft",
          result: result.data,
        };
      },
      {
        body: t.Optional(
          t.Object({
            mode: t.Optional(t.Union([t.Literal("draft"), t.Literal("live")])),
          }),
        ),
      },
    )

    .post(
      "/approve/:pipelineId",
      async ({ params, body }) => {
        return backend.approvePipelineStep(params.pipelineId, body.step, {
          target: body.target,
          metadata: body.metadata,
        });
      },
      {
        body: t.Object({
          step: t.Number(),
          target: t.Optional(t.Unknown()),
          metadata: t.Optional(t.Record(t.String(), t.Unknown())),
        }),
      },
    )

    .post("/cancel/:pipelineId", ({ params }) =>
      backend.cancelPipeline(params.pipelineId),
    )

    .post("/keyword-research", ({ body }) => backend.researchKeywords(body.topic), {
      body: t.Object({
        topic: t.String({ minLength: 1 }),
      }),
    })

    .get("/list", ({ query }) => {
      const limit = Math.min(Math.max(Number(query?.limit) || 20, 1), 100);
      return backend.listWorkflows(limit);
    })

    .get("/articles/published", ({ query }) => {
      const limit = Math.min(Math.max(Number(query?.limit) || 20, 1), 100);
      return backend.listPublishedArticles(limit);
    })

    .get("/models", () => backend.getModels())

    .post("/intelligence", async ({ request, set }) => {
      const requestId = getRequestIdFromRequest(request);
      set.headers["x-request-id"] = requestId;
      const signature = request.headers.get("x-webhook-signature");
      if (!signature) {
        return createApiError(
          set,
          requestId,
          401,
          "missing_signature",
          "Missing X-Webhook-Signature header",
        );
      }

      if (!env.WEBHOOK_SECRET) {
        return createApiError(
          set,
          requestId,
          500,
          "service_misconfigured",
          "WEBHOOK_SECRET is not configured",
        );
      }

      const body = await request.text();
      const [valid, reason] = verifySignature(
        body,
        signature,
        env.WEBHOOK_SECRET,
      );

      if (!valid) {
        return createApiError(
          set,
          requestId,
          403,
          "invalid_signature",
          "Invalid webhook signature",
          { reason },
        );
      }

      let payload: { event?: string; data?: unknown };
      try {
        payload = JSON.parse(body);
      } catch {
        return createApiError(
          set,
          requestId,
          400,
          "invalid_json",
          "Invalid JSON body",
        );
      }

      const event = payload.event ?? "unknown";

      logger.info("[nanoclaw] intelligence event received", {
        requestId,
        event,
      });

      return { received: true, event, timestamp: new Date().toISOString() };
    });
}
