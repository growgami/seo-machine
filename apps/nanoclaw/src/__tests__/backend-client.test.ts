import { afterEach, describe, expect, it, mock } from "bun:test";

import { createBackendClient } from "../backend-client";

describe("backend-client timeouts", () => {
  const originalTimeout = AbortSignal.timeout;

  afterEach(() => {
    AbortSignal.timeout = originalTimeout;
  });

  it("uses a short timeout for health checks", async () => {
    let timeoutMs = 0;
    AbortSignal.timeout = mock((ms: number) => {
      timeoutMs = ms;
      return new AbortController().signal;
    });

    const client = createBackendClient({
      baseUrl: "https://backend.test",
      fetchImpl: mock(
        async () =>
          new Response(JSON.stringify({ status: "ok" }), {
            headers: { "content-type": "application/json" },
          }),
      ) as unknown as typeof fetch,
    });

    await client.health();

    expect(timeoutMs).toBe(5_000);
  });

  it("uses an extended timeout for pipeline creation", async () => {
    let timeoutMs = 0;
    AbortSignal.timeout = mock((ms: number) => {
      timeoutMs = ms;
      return new AbortController().signal;
    });

    const client = createBackendClient({
      baseUrl: "https://backend.test",
      fetchImpl: mock(
        async () =>
          new Response(
            JSON.stringify({
              pipelineId: "pipe-123",
              workflowId: "wf-123",
              state: {},
            }),
            {
              headers: { "content-type": "application/json" },
            },
          ),
      ) as unknown as typeof fetch,
    });

    await client.createPipeline({
      topic: "Stablecoins",
      workflowId: "wf-123",
    });

    expect(timeoutMs).toBe(150_000);
  });
});
