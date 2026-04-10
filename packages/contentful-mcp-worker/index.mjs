import { readFileSync } from "node:fs";
import process from "node:process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { z } from "zod";

const requestSchema = z.object({
  command: z.enum(["validateModel", "uploadAsset", "createDraftEntry"]),
  payload: z.record(z.string(), z.unknown()),
});

function loadRequest() {
  const raw = process.argv[2]
    ? readFileSync(process.argv[2], "utf8")
    : readFileSync(0, "utf8");
  return requestSchema.parse(JSON.parse(raw));
}

function print(result) {
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

async function createConnectedClient() {
  const transport = new StdioClientTransport({
    command: process.platform === "win32" ? "npx.cmd" : "npx",
    args: ["-y", "@contentful/mcp-server"],
    env: {
      ...process.env,
      CONTENTFUL_MANAGEMENT_TOKEN: process.env.CONTENTFUL_MANAGEMENT_TOKEN,
      CONTENTFUL_SPACE_ID: process.env.CONTENTFUL_SPACE_ID,
      CONTENTFUL_ENVIRONMENT: process.env.CONTENTFUL_ENVIRONMENT || "master",
    },
  });

  const client = new Client(
    {
      name: "seo-machine-contentful-worker",
      version: "0.1.0",
    },
    {
      capabilities: {},
    },
  );

  await client.connect(transport);
  return client;
}

async function callTool(client, name, args) {
  const result = await client.callTool({
    name,
    arguments: args,
  });

  const parts = Array.isArray(result.content) ? result.content : [];
  const text = parts
    .map((part) => ("text" in part ? part.text : undefined))
    .filter(Boolean)
    .join("\n");

  try {
    return text ? JSON.parse(text) : result;
  } catch {
    return text || result;
  }
}

const MAX_RETRIES = 3;
const RETRY_BASE_MS = 500;

async function withRetry(fn, label) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const isLast = attempt === MAX_RETRIES;
      const errMsg = err instanceof Error ? err.message : String(err);
      if (isLast) {
        print({
          ok: false,
          error: errMsg,
          code: err?.code ?? "TOOL_ERROR",
          attempt,
          label,
        });
        process.exitCode = 1;
        throw lastError;
      }
      const delay = RETRY_BASE_MS * 2 ** (attempt - 1);
      process.stderr.write(
        `[contentful-mcp-worker] ${label} attempt ${attempt} failed: ${errMsg}. Retrying in ${delay}ms...\n`,
      );
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}

async function main() {
  const request = loadRequest();
  const client = await withRetry(() => createConnectedClient(), "connect");

  try {
    switch (request.command) {
      case "validateModel": {
        const tools = await withRetry(() => client.listTools(), "listTools");
        print({
          ok: true,
          tools: tools.tools?.map((tool) => tool.name) ?? [],
        });
        return;
      }
      case "uploadAsset": {
        const result = await withRetry(
          () => callTool(client, "upload_asset", request.payload),
          "uploadAsset",
        );
        print({ ok: true, result });
        return;
      }
      case "createDraftEntry": {
        const result = await withRetry(
          () => callTool(client, "create_entry", request.payload),
          "createDraftEntry",
        );
        print({ ok: true, result });
        return;
      }
    }
  } finally {
    await client.close();
  }
}

main()
  .then(() => {
    // Ensure process exits even if MCP child process keeps the event loop alive.
    // Do NOT .unref() — we need the timer to fire even if no other work is pending.
    setTimeout(() => process.exit(0), 1000);
  })
  .catch((error) => {
    print({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      code: error?.code ?? "UNHANDLED_ERROR",
    });
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 1000);
  });
