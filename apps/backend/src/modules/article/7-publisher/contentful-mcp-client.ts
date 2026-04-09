import { join } from "node:path";

import { env } from "../../../env";
import type { ContentfulDraftResult, ContentfulEntryFields } from "./model";

interface WorkerSuccess<T = unknown> {
  ok: true;
  result?: T;
  tools?: string[];
}

interface WorkerFailure {
  ok: false;
  error: string;
}

type WorkerResponse<T = unknown> = WorkerSuccess<T> | WorkerFailure;

function workerPath(): string {
  return join(process.cwd(), "packages/contentful-mcp-worker/index.mjs");
}

async function runWorker<T>(
  command: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const proc = Bun.spawn(["node", workerPath()], {
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
    env: {
      // Only pass required vars — don't leak all secrets to worker subprocess
      PATH: process.env.PATH,
      NODE_ENV: process.env.NODE_ENV,
      CONTENTFUL_MANAGEMENT_TOKEN: env.CONTENTFUL_MANAGEMENT_TOKEN,
      CONTENTFUL_SPACE_ID: env.CONTENTFUL_SPACE_ID,
      CONTENTFUL_ENVIRONMENT: env.CONTENTFUL_ENVIRONMENT,
    },
  });

  // Write input and close stdin
  const input = JSON.stringify({ command, payload });
  proc.stdin.write(input);
  proc.stdin.end();

  // Race against timeout
  const timeout = 60_000;
  const exitCode = await Promise.race([
    proc.exited,
    new Promise<never>((_, reject) =>
      setTimeout(() => {
        proc.kill();
        reject(new Error(`Worker timed out after ${timeout}ms for ${command}`));
      }, timeout),
    ),
  ]);

  if (exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    const stdout = await new Response(proc.stdout).text();
    throw new Error(stderr || stdout || `Worker failed for ${command}`);
  }

  const stdout = await new Response(proc.stdout).text();
  const parsed = JSON.parse(stdout.trim()) as WorkerResponse<T>;
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  return parsed.result as T;
}

export function isMcpConfigured(): boolean {
  return Boolean(
    env.CONTENTFUL_MANAGEMENT_TOKEN &&
    env.CONTENTFUL_SPACE_ID &&
    env.ARTICLE_PUBLISHER_MODE === "mcp",
  );
}

export async function validateMcpModel(): Promise<string[]> {
  const result = await runWorker<{ tools?: string[] }>("validateModel", {});
  return result?.tools ?? [];
}

export async function uploadAssetViaMcp(
  url: string,
  title: string,
): Promise<{ assetId?: string; [key: string]: unknown }> {
  return runWorker("uploadAsset", {
    title,
    url,
  });
}

export async function createDraftEntryViaMcp(
  fields: ContentfulEntryFields,
): Promise<ContentfulDraftResult> {
  const result = await runWorker<Record<string, unknown>>("createDraftEntry", {
    contentTypeId: "article",
    fields,
  });

  return {
    entryId:
      typeof result.entryId === "string"
        ? result.entryId
        : typeof result.id === "string"
          ? result.id
          : "",
    editorUrl:
      typeof result.editorUrl === "string" ? result.editorUrl : undefined,
  };
}
