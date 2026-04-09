import { env } from "./env";

const DEFAULT_TIMEOUT_MS = 30_000;
const HEALTH_TIMEOUT_MS = 5_000;
const PIPELINE_CREATE_TIMEOUT_MS = 150_000;

type FetchLike = typeof fetch;

export class BackendClientError extends Error {
  readonly code:
    | "upstream_http_error"
    | "upstream_network_error"
    | "upstream_timeout";
  readonly method: string;
  readonly path: string;
  readonly upstreamStatus?: number;
  readonly upstreamBody?: string;

  constructor(params: {
    code: BackendClientError["code"];
    method: string;
    path: string;
    message: string;
    upstreamStatus?: number;
    upstreamBody?: string;
    cause?: unknown;
  }) {
    super(params.message, params.cause ? { cause: params.cause } : undefined);
    this.name = "BackendClientError";
    this.code = params.code;
    this.method = params.method;
    this.path = params.path;
    this.upstreamStatus = params.upstreamStatus;
    this.upstreamBody = params.upstreamBody;
  }
}

export interface CreatePipelineParams {
  topic: string;
  workflowId: string;
  pipelineId?: string;
  publishTarget?: "contentful" | "google-docs" | "both" | "none";
  approvalGates?: number[];
  metadata?: Record<string, unknown>;
}

export interface BackendClient {
  health(): Promise<Record<string, unknown>>;
  createPipeline(params: CreatePipelineParams): Promise<{
    pipelineId: string;
    workflowId: string;
    state: unknown;
  }>;
  getPipelineState(pipelineId: string): Promise<unknown>;
  approvePipelineStep(
    pipelineId: string,
    step: number,
    extra?: { target?: unknown; metadata?: Record<string, unknown> },
  ): Promise<{ success: boolean }>;
  cancelPipeline(pipelineId: string): Promise<{ success: boolean }>;
  saveMetadata(
    workflowId: string,
    metadata: {
      title: string;
      keywords: string;
      topic?: string;
      description?: string;
      tags?: string;
      articleType?: string;
      targetLength?: string;
      tone?: string;
      targetAudience?: string;
    },
  ): Promise<{ success: boolean }>;
  getWorkflowStatus(workflowId: string): Promise<unknown>;
  getStepData(workflowId: string, step: number): Promise<unknown>;
  getContent(workflowId: string): Promise<{ data: unknown }>;
  getSnapshot(workflowId: string): Promise<{ data: unknown }>;
  getSeo(workflowId: string): Promise<{ data: unknown }>;
  getImages(workflowId: string): Promise<{ data: unknown[] }>;
  publish(
    workflowId: string,
    data: {
      content: string;
      seo: {
        title: string;
        metaDescription: string;
        slug: string;
        topicId: string;
        keyTakeaways?: string[];
      };
      images?: unknown[];
      publishMode?: "draft" | "live";
    },
  ): Promise<{ data: unknown }>;
  listWorkflows(
    limit?: number,
  ): Promise<{ workflows: unknown[]; count: number }>;
  listPublishedArticles(
    limit?: number,
  ): Promise<{ articles: unknown[]; count: number }>;
  researchKeywords(topic: string): Promise<unknown>;
  getModels(): Promise<{ models: unknown[] }>;
}

export function createBackendClient(params?: {
  baseUrl?: string;
  authKey?: string;
  fetchImpl?: FetchLike;
}) {
  const baseUrl = (params?.baseUrl ?? env.BACKEND_URL).replace(/\/$/, "");
  const authKey = params?.authKey ?? env.BACKEND_AUTH_KEY;
  const fetchImpl = params?.fetchImpl ?? fetch;

  function headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (authKey) h.Authorization = `Bearer ${authKey}`;
    return h;
  }

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    timeoutMs: number = DEFAULT_TIMEOUT_MS,
  ): Promise<T> {
    const url = `${baseUrl}${path}`;
    const signal = AbortSignal.timeout(timeoutMs);

    try {
      const res = await fetchImpl(url, {
        method,
        headers: headers(),
        body: body ? JSON.stringify(body) : undefined,
        signal,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new BackendClientError({
          code: "upstream_http_error",
          method,
          path,
          message: `Backend ${method} ${path} failed with status ${res.status}`,
          upstreamStatus: res.status,
          upstreamBody: text.slice(0, 1_000),
        });
      }

      const contentType = res.headers.get("content-type");
      if (contentType?.includes("application/json")) {
        return res.json() as Promise<T>;
      }

      return res.text() as unknown as T;
    } catch (error) {
      if (error instanceof BackendClientError) throw error;

      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new BackendClientError({
          code: "upstream_timeout",
          method,
          path,
          message: `Backend ${method} ${path} timed out after ${timeoutMs}ms`,
          cause: error,
        });
      }

      throw new BackendClientError({
        code: "upstream_network_error",
        method,
        path,
        message: `Backend ${method} ${path} failed before a response was received`,
        cause: error,
      });
    }
  }

  const client: BackendClient = {
    health() {
      return request<Record<string, unknown>>(
        "GET",
        "/health",
        undefined,
        HEALTH_TIMEOUT_MS,
      );
    },

    createPipeline(params) {
      return request<{
        pipelineId: string;
        workflowId: string;
        state: unknown;
      }>(
        "POST",
        "/article/pipeline",
        {
          topic: params.topic,
          workflowId: params.workflowId,
          pipelineId: params.pipelineId,
          publishTarget: params.publishTarget,
          approvalGates: params.approvalGates,
          metadata: params.metadata,
        },
        PIPELINE_CREATE_TIMEOUT_MS,
      );
    },

    getPipelineState(pipelineId) {
      return request<unknown>("GET", `/article/pipeline/${pipelineId}`);
    },

    approvePipelineStep(pipelineId, step, extra) {
      return request<{ success: boolean }>(
        "POST",
        `/article/pipeline/${pipelineId}/approve`,
        { step, ...extra },
      );
    },

    cancelPipeline(pipelineId) {
      return request<{ success: boolean }>(
        "POST",
        `/article/pipeline/${pipelineId}/cancel`,
      );
    },

    saveMetadata(workflowId, metadata) {
      return request<{ success: boolean }>(
        "POST",
        `/article/metadata/${workflowId}`,
        metadata,
      );
    },

    getWorkflowStatus(workflowId) {
      return request<unknown>("GET", `/article/status/${workflowId}`);
    },

    getStepData(workflowId, step) {
      return request<unknown>(
        "GET",
        `/article/data/${workflowId}/step/${step}`,
      );
    },

    getContent(workflowId) {
      return request<{ data: unknown }>(
        "GET",
        `/article/studio/${workflowId}/content`,
      );
    },

    getSnapshot(workflowId) {
      return request<{ data: unknown }>(
        "GET",
        `/article/studio/${workflowId}/snapshot`,
      );
    },

    getSeo(workflowId) {
      return request<{ data: unknown }>(
        "GET",
        `/article/studio/${workflowId}/seo`,
      );
    },

    getImages(workflowId) {
      return request<{ data: unknown[] }>(
        "GET",
        `/article/studio/${workflowId}/images`,
      );
    },

    publish(workflowId, data) {
      return request<{ data: unknown }>(
        "POST",
        `/article/studio/${workflowId}/publish`,
        data,
      );
    },

    async listWorkflows(limit = 20) {
      try {
        return await request<{ workflows: unknown[]; count: number }>(
          "GET",
          `/article/list?limit=${limit}`,
        );
      } catch {
        return { workflows: [], count: 0 };
      }
    },

    listPublishedArticles(limit = 20) {
      return request<{ articles: unknown[]; count: number }>(
        "GET",
        `/article/published?limit=${limit}`,
      );
    },

    researchKeywords(topic) {
      return request<unknown>("POST", "/keyword-research", { topic });
    },

    getModels() {
      return request<{ models: unknown[] }>("GET", "/article/models");
    },
  };

  return client;
}

export const backendClient = createBackendClient();
