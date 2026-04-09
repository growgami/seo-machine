import * as Sentry from "@sentry/bun";
import { shutdownPostHog } from "./analytics";
import { shutdownLangfuse } from "./lib/langfuse";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV || "development",
  enabled: !!process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
});

import { redis } from "bun";
import { cors } from "@elysiajs/cors";
import { opentelemetry } from "@elysiajs/opentelemetry";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-node";
import { Elysia } from "elysia";

async function checkRedis(): Promise<{
  ok: boolean;
  usedMemory: string | null;
  keyCount: number | null;
}> {
  try {
    await redis.set("health:ping", "ok");
    const val = await redis.get("health:ping");
    return { ok: val === "ok", usedMemory: null, keyCount: null };
  } catch {
    return { ok: false, usedMemory: null, keyCount: null };
  }
}

import { env } from "./env";
import { authMiddleware } from "./middleware/auth";
import { brandConfigController } from "./middleware/brand-config-routes";
import { rateLimitMiddleware } from "./middleware/rate-limit";
import { analyticsController } from "./modules/analytics";
import { articleController } from "./modules/article";
import { factCheckerController } from "./modules/fact-checker";
import { imageGenerationController } from "./modules/image-generation";
import { keywordResearchController } from "./modules/keyword-research";
import { clickupController } from "./modules/clickup";

const spanProcessors =
  env.AXIOM_TOKEN && env.AXIOM_DATASET
    ? [
        new BatchSpanProcessor(
          new OTLPTraceExporter({
            url: "https://api.axiom.co/v1/traces",
            headers: {
              Authorization: `Bearer ${env.AXIOM_TOKEN}`,
              "X-Axiom-Dataset": env.AXIOM_DATASET,
            },
          }),
        ),
      ]
    : [];

export const app = new Elysia()
  .use(opentelemetry({ spanProcessors }))
  .use(
    cors({
      origin:
        env.NODE_ENV === "production"
          ? [/^https:\/\/web(-[a-z0-9]+)?-jins-projects-d67d72af\.vercel\.app$/]
          : /^https?:\/\/localhost(:\d+)?$/,
    }),
  )
  .use(authMiddleware)
  .use(rateLimitMiddleware())
  .use(brandConfigController)
  .use(articleController)
  .use(analyticsController)
  .use(factCheckerController)
  .use(imageGenerationController)
  .use(keywordResearchController)
  .use(clickupController)
  .get("/health", async () => {
    const redisInfo = await checkRedis();
    return {
      status: redisInfo.ok ? "ok" : "degraded",
      version: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
      uptime: Math.floor(process.uptime()),
    };
  });

app.listen(Number(env.PORT ?? 3050));
export type App = typeof app;

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
console.log(`PostHog: ${process.env.POSTHOG_KEY ? "configured" : "missing"}`);

process.on("SIGTERM", async () => {
  await Promise.all([shutdownPostHog(), shutdownLangfuse()]);
  process.exit(0);
});
process.on("SIGINT", async () => {
  await Promise.all([shutdownPostHog(), shutdownLangfuse()]);
  process.exit(0);
});
