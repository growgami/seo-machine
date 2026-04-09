import { t } from "elysia";

const envSchema = t.Object({
  NODE_ENV: t.String({
    enum: ["development", "test", "production"],
    default: "development",
  }),
  PORT: t.Number({ default: 3050 }),

  // DB
  REDIS_URL: t.String({ default: "redis://localhost:6379" }),
  DATABASE_URL: t.String({ default: "" }),

  // AI Providers
  SYNTHETIC_OPENAI_API_KEY: t.String({ default: "" }),
  OPENROUTER_API_KEY: t.String({ default: "" }),
  CEREBRAS_API_KEY: t.String({ default: "" }),
  EXA_API_KEY: t.String({ default: "" }),
  PARALLEL_API_KEY: t.String({ default: "" }),

  // Perplexity (researcher)
  PERPLEXITY_API_KEY: t.String({ default: "" }),

  // Logging
  AXIOM_TOKEN: t.String({ default: "" }),
  AXIOM_DATASET: t.String({ default: "" }),

  // Google Cloud (Vertex AI)
  GOOGLE_AI_STUDIO_KEY: t.String({ default: "" }),

  // Cloudinary
  CLOUDINARY_CLOUD_NAME: t.String({ default: "" }),
  CLOUDINARY_API_KEY: t.String({ default: "" }),
  CLOUDINARY_API_SECRET: t.String({ default: "" }),

  // Image generation
  GEMINI_IMAGE_API_KEY: t.String({ default: "" }),
  TOGETHER_API_KEY: t.String({ default: "" }),

  // Sentry
  SENTRY_DSN: t.String({ default: "" }),

  // Langfuse (LLM tracing)
  LANGFUSE_SECRET_KEY: t.String({ default: "" }),
  LANGFUSE_PUBLIC_KEY: t.String({ default: "" }),
  LANGFUSE_BASE_URL: t.String({ default: "https://us.cloud.langfuse.com" }),

  // CORS
  CORS_ORIGINS: t.String({ default: "" }),

  // Auth
  API_AUTH_KEY: t.String({ default: "" }),

  // Contentful CMA (optional — needed for publisher)
  CONTENTFUL_MANAGEMENT_TOKEN: t.String({ default: "" }),
  CONTENTFUL_SPACE_ID: t.String({ default: "" }),
  CONTENTFUL_ENVIRONMENT: t.String({ default: "master" }),
  CONTENTFUL_CONTENT_TYPE_ID: t.String({ default: "article" }),
  CONTENTFUL_FALLBACK_TOPIC_ID: t.String({ default: "2n9CfX8fVtJeKFM0GSF6r0" }),
  ARTICLE_PUBLISHER_MODE: t.Union([t.Literal("legacy"), t.Literal("mcp")], {
    default: "legacy",
  }),

  // Google APIs (optional — needed for Docs export + GA4)
  GOOGLE_SERVICE_ACCOUNT_JSON: t.String({ default: "" }),
  GOOGLE_DOCS_FOLDER_ID: t.String({ default: "" }),
  GA4_PROPERTY_ID: t.String({ default: "" }),
  GOOGLE_SEARCH_CONSOLE_PROPERTY: t.String({ default: "" }),

  // SEO Tools (future — stubs)
  AHREFS_API_KEY: t.String({ default: "" }),
  MOZ_API_KEY: t.String({ default: "" }),
  SEMRUSH_API_KEY: t.String({ default: "" }),

  // ClickUp integration (optional — needed for keyword brief ingestion)
  CLICKUP_API_KEY: t.String({ default: "" }),
  CLICKUP_LIST_ID: t.String({ default: "" }),
  CLICKUP_POLL_INTERVAL_MS: t.Number({ default: 300000 }), // 5 min
  CLICKUP_AUTO_APPROVE: t.String({ default: "true" }),
  CLICKUP_PUBLISH_TARGET: t.String({ default: "contentful" }),
});

export const env = createEnv(envSchema.properties, Bun.env) as {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;

  REDIS_URL: string;
  DATABASE_URL?: string;

  SYNTHETIC_OPENAI_API_KEY: string;
  OPENROUTER_API_KEY: string;
  CEREBRAS_API_KEY: string;
  EXA_API_KEY: string;
  PARALLEL_API_KEY: string;

  // Perplexity
  PERPLEXITY_API_KEY: string;

  AXIOM_TOKEN: string;
  AXIOM_DATASET: string;

  GOOGLE_AI_STUDIO_KEY: string;

  CLOUDINARY_CLOUD_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;

  GEMINI_IMAGE_API_KEY?: string;
  TOGETHER_API_KEY?: string;

  SENTRY_DSN?: string;

  // Langfuse
  LANGFUSE_SECRET_KEY?: string;
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_BASE_URL: string;

  CORS_ORIGINS?: string;

  API_AUTH_KEY?: string;

  // Contentful CMA
  CONTENTFUL_MANAGEMENT_TOKEN?: string;
  CONTENTFUL_SPACE_ID?: string;
  CONTENTFUL_ENVIRONMENT: string;
  CONTENTFUL_CONTENT_TYPE_ID: string;
  CONTENTFUL_FALLBACK_TOPIC_ID: string;
  ARTICLE_PUBLISHER_MODE: "legacy" | "mcp";

  // Google APIs
  GOOGLE_SERVICE_ACCOUNT_JSON?: string;
  GOOGLE_DOCS_FOLDER_ID?: string;
  GA4_PROPERTY_ID?: string;
  GOOGLE_SEARCH_CONSOLE_PROPERTY?: string;

  // SEO Tools
  AHREFS_API_KEY?: string;
  MOZ_API_KEY?: string;
  SEMRUSH_API_KEY?: string;

  // ClickUp integration
  CLICKUP_API_KEY?: string;
  CLICKUP_LIST_ID: string;
  CLICKUP_POLL_INTERVAL_MS: number;
  CLICKUP_AUTO_APPROVE: string;
  CLICKUP_PUBLISH_TARGET?: string;
};

function validateEnv() {
  // Skip warnings during test runs to keep output clean
  if (env.NODE_ENV === "test") return;

  const warnings: string[] = [];

  const checkNotPlaceholder = (key: string, value?: string) => {
    if (value === "placeholder")
      warnings.push(
        `${key} is set to "placeholder" — feature will be disabled`,
      );
  };

  checkNotPlaceholder("CLOUDINARY_API_KEY", env.CLOUDINARY_API_KEY);
  checkNotPlaceholder("CLOUDINARY_CLOUD_NAME", env.CLOUDINARY_CLOUD_NAME);
  checkNotPlaceholder("CLOUDINARY_API_SECRET", env.CLOUDINARY_API_SECRET);

  if (!env.OPENROUTER_API_KEY)
    warnings.push("OPENROUTER_API_KEY not set — LLM calls will fail");
  if (!env.EXA_API_KEY)
    warnings.push("EXA_API_KEY not set — keyword research will fail");
  if (!env.GOOGLE_AI_STUDIO_KEY)
    warnings.push("GOOGLE_AI_STUDIO_KEY not set — Gemini calls will fail");
  if (!env.CLOUDINARY_CLOUD_NAME)
    warnings.push("CLOUDINARY_CLOUD_NAME not set — image uploads will fail");
  if (!env.CONTENTFUL_MANAGEMENT_TOKEN)
    warnings.push("CONTENTFUL_MANAGEMENT_TOKEN not set — publisher disabled");
  if (!env.SENTRY_DSN)
    warnings.push("SENTRY_DSN not set — error tracking disabled");
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON)
    warnings.push(
      "GOOGLE_SERVICE_ACCOUNT_JSON not set — Google Docs export disabled",
    );
  if (!env.CLICKUP_API_KEY)
    warnings.push("CLICKUP_API_KEY not set — ClickUp integration disabled");

  if (warnings.length > 0) {
    console.warn("⚠ Environment warnings:");
    for (const w of warnings) console.warn(`  - ${w}`);
  }
}

validateEnv();

function createEnv<T>(
  schema: T,
  runtimeEnv: Record<string, string | undefined>,
): Record<string, unknown> {
  const parsed: Record<string, unknown> = {};

  for (const key in schema) {
    const value = runtimeEnv[key];

    // Check if required (no default property)
    const schemaValue = schema[key as keyof typeof schema];
    const hasDefault = "default" in (schemaValue as object);
    const isRequired = !hasDefault;

    if (value === undefined) {
      if (isRequired) {
        throw new Error(`Missing required environment variable: ${key}`);
      }
      // Use default if available
      if ("default" in (schemaValue as object)) {
        parsed[key] = (schemaValue as { default: string }).default;
      }
      continue;
    }

    // Validate minLength for string fields
    const schemaMinLength = (schemaValue as Record<string, unknown>)
      ?.minLength as number | undefined;
    if (
      schemaMinLength !== undefined &&
      typeof value === "string" &&
      value.length < schemaMinLength
    ) {
      throw new Error(
        `Environment variable ${key} must be at least ${schemaMinLength} character(s), got: "${value}"`,
      );
    }

    // Coerce numeric fields from string env vars
    const schemaType = (schemaValue as Record<string, unknown>)?.type;
    if (schemaType === "number") {
      const parsed_num = Number(value);
      if (!Number.isFinite(parsed_num)) {
        throw new Error(
          `Environment variable ${key} must be a valid number, got: ${value}`,
        );
      }
      parsed[key] = parsed_num;
    } else if (schemaType === "union") {
      // Validate union/enum types — extract allowed literals from anyOf
      const anyOf = (schemaValue as Record<string, unknown>)?.anyOf as
        | Array<{ const?: string }>
        | undefined;
      if (anyOf) {
        const allowed = anyOf
          .filter((v) => v.const !== undefined)
          .map((v) => v.const);
        if (allowed.length > 0 && !allowed.includes(value)) {
          throw new Error(
            `Environment variable ${key} must be one of [${allowed.join(", ")}], got: "${value}"`,
          );
        }
      }
      parsed[key] = value;
    } else {
      parsed[key] = value;
    }
  }

  return parsed;
}
