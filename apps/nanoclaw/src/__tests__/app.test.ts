import { createNanoclawApp } from "../app";
import {
  type CreatePipelineParams,
  type BackendClient,
  BackendClientError,
} from "../backend-client";
import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";

function buildEnv(overrides: Record<string, string | number> = {}) {
  return {
    PORT: 3060,
    NODE_ENV: "test" as const,
    BACKEND_URL: "http://backend.test",
    BACKEND_AUTH_KEY: "backend-key",
    NANOCLAW_API_KEY: "nanoclaw-key",
    SENTRY_DSN: "",
    CORS_ORIGINS: "",
    WEBHOOK_SECRET: "secret",
    ...overrides,
  };
}

function createMockBackend(overrides: Partial<BackendClient> = {}): BackendClient {
  return {
    health: async () => ({ status: "ok" }),
    createPipeline: async () => ({
      pipelineId: "pipe-123",
      workflowId: "wf-123",
      state: {},
    }),
    getPipelineState: async () => ({ status: "running" }),
    approvePipelineStep: async () => ({ success: true }),
    cancelPipeline: async () => ({ success: true }),
    saveMetadata: async () => ({ success: true }),
    getWorkflowStatus: async () => ({ status: "running" }),
    getStepData: async () => ({ ok: true }),
    getContent: async () => ({ data: { content: "body", title: "Title" } }),
    getSnapshot: async () => ({ data: null }),
    getSeo: async () => ({
      data: {
        title: "SEO title",
        metaDescription: "desc",
        slug: "slug",
        topicId: "topic",
      },
    }),
    getImages: async () => ({ data: [] }),
    publish: async () => ({ data: { entryId: "entry-1" } }),
    listWorkflows: async () => ({ workflows: [], count: 0 }),
    listPublishedArticles: async () => ({ articles: [], count: 0 }),
    researchKeywords: async () => ({ topic: "stablecoins" }),
    getModels: async () => ({ models: [] }),
    ...overrides,
  };
}

describe("nanoclaw app", () => {
  const logger = {
    error: mock(() => {}),
    info: mock(() => {}),
    warn: mock(() => {}),
  };

  beforeEach(() => {
    logger.error.mockClear();
    logger.info.mockClear();
    logger.warn.mockClear();
  });

  afterEach(() => {
    logger.error.mockClear();
    logger.info.mockClear();
    logger.warn.mockClear();
  });

  it("allows public health checks without auth", async () => {
    const app = createNanoclawApp({
      env: buildEnv(),
      backend: createMockBackend(),
      logger,
    });

    const response = await app.handle(new Request("http://localhost/health"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.backend.status).toBe("ok");
  });

  it("rejects protected routes without auth", async () => {
    const app = createNanoclawApp({
      env: buildEnv(),
      backend: createMockBackend(),
      logger,
    });

    const response = await app.handle(
      new Request("http://localhost/status/test"),
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error.code).toBe("unauthorized");
  });

  it("auto-starts pipelines when autoApprove is enabled", async () => {
    const createPipeline = mock(async () => ({
      pipelineId: "pipe-123",
      workflowId: "wf-123",
      state: {},
    }));
    const approvePipelineStep = mock(async () => ({ success: true }));

    const app = createNanoclawApp({
      env: buildEnv(),
      backend: createMockBackend({
        createPipeline,
        approvePipelineStep,
      }),
      logger,
    });

    const response = await app.handle(
      new Request("http://localhost/generate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer nanoclaw-key",
        },
        body: JSON.stringify({
          topic: "Stablecoin yield strategies",
          articleType: "guide",
          targetLength: "long",
          tone: "technical",
          targetAudience: "developers",
        }),
      }),
    );
    const body = await response.json();
    const createPipelineCall = createPipeline.mock.calls[0] as unknown as
      | [CreatePipelineParams]
      | undefined;

    expect(response.status).toBe(200);
    expect(body.status).toBe("started");
    expect(body.approvalRequired).toBe(false);
    expect(createPipelineCall?.[0].approvalGates).toEqual([]);
    expect(createPipelineCall?.[0].metadata).toMatchObject({
      keywords: "Stablecoin yield strategies",
      topic: "Stablecoin yield strategies",
      articleType: "guide",
      targetLength: "long",
      tone: "technical",
      targetAudience: "developers",
    });
    expect(approvePipelineStep).toHaveBeenCalledWith("pipe-123", 0);
  });

  it("keeps pipelines paused when autoApprove is disabled", async () => {
    const createPipeline = mock(async () => ({
      pipelineId: "pipe-123",
      workflowId: "wf-123",
      state: {},
    }));
    const approvePipelineStep = mock(async () => ({ success: true }));

    const app = createNanoclawApp({
      env: buildEnv(),
      backend: createMockBackend({
        createPipeline,
        approvePipelineStep,
      }),
      logger,
    });

    const response = await app.handle(
      new Request("http://localhost/generate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer nanoclaw-key",
        },
        body: JSON.stringify({
          topic: "Stablecoin yield strategies",
          autoApprove: false,
        }),
      }),
    );
    const body = await response.json();
    const createPipelineCall = createPipeline.mock.calls[0] as unknown as
      | [CreatePipelineParams]
      | undefined;

    expect(response.status).toBe(200);
    expect(body.status).toBe("awaiting_approval");
    expect(body.approvalRequired).toBe(true);
    expect(createPipelineCall?.[0].approvalGates).toEqual([0, 6]);
    expect(approvePipelineStep).not.toHaveBeenCalled();
  });

  it("maps upstream errors to consistent gateway errors", async () => {
    const app = createNanoclawApp({
      env: buildEnv(),
      backend: createMockBackend({
        getPipelineState: async () => {
          throw new BackendClientError({
            code: "upstream_http_error",
            method: "GET",
            path: "/article/pipeline/pipe-123",
            message: "backend exploded",
            upstreamStatus: 500,
            upstreamBody: "redis unavailable",
          });
        },
      }),
      logger,
    });

    const response = await app.handle(
      new Request("http://localhost/status/pipeline/pipe-123", {
        headers: {
          authorization: "Bearer nanoclaw-key",
        },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error.code).toBe("upstream_http_error");
    expect(body.error.details.upstreamStatus).toBe(500);
  });

  it("verifies the intelligence webhook signature", async () => {
    const payload = JSON.stringify({
      event: "intelligence.quality_gate_update",
      data: { workflowId: "wf-123" },
    });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", "secret")
      .update(`${timestamp}.${payload}`)
      .digest("hex");

    const app = createNanoclawApp({
      env: buildEnv(),
      backend: createMockBackend(),
      logger,
    });

    const response = await app.handle(
      new Request("http://localhost/intelligence", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-webhook-signature": `t=${timestamp},v1=${signature}`,
        },
        body: payload,
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.received).toBe(true);
    expect(body.event).toBe("intelligence.quality_gate_update");
  });
});
