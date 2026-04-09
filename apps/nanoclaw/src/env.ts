export interface NanoclawEnv {
  PORT: number;
  NODE_ENV: "development" | "test" | "production";
  LCM_BACKEND_URL: string;
  LCM_AUTH_KEY: string;
  NANOCLAW_API_KEY: string;
  SENTRY_DSN: string;
  CORS_ORIGINS: string;
  WEBHOOK_SECRET: string;
}

export interface EnvValidationResult {
  errors: string[];
  warnings: string[];
}

function parsePort(value?: string): number {
  const port = Number(value ?? 3060);
  if (!Number.isFinite(port) || !Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid PORT value: ${value}`);
  }
  return port;
}

function parseNodeEnv(value?: string): NanoclawEnv["NODE_ENV"] {
  if (value === "production" || value === "test") return value;
  return "development";
}

export function createNanoclawEnv(
  source: Record<string, string | undefined> = process.env,
): NanoclawEnv {
  return {
    PORT: parsePort(source.PORT),
    NODE_ENV: parseNodeEnv(source.NODE_ENV),
    LCM_BACKEND_URL: source.LCM_BACKEND_URL ?? "http://localhost:3050",
    LCM_AUTH_KEY: source.LCM_AUTH_KEY ?? "",
    NANOCLAW_API_KEY: source.NANOCLAW_API_KEY ?? "",
    SENTRY_DSN: source.SENTRY_DSN ?? "",
    CORS_ORIGINS: source.CORS_ORIGINS ?? "",
    WEBHOOK_SECRET: source.WEBHOOK_SECRET ?? "",
  };
}

export function validateNanoclawEnv(env: NanoclawEnv): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!env.LCM_BACKEND_URL) {
    errors.push("LCM_BACKEND_URL must be configured");
  }

  if (env.NODE_ENV === "production") {
    if (!env.NANOCLAW_API_KEY) {
      errors.push("NANOCLAW_API_KEY is required in production");
    }
    if (!env.LCM_AUTH_KEY) {
      errors.push("LCM_AUTH_KEY is required in production");
    }
    if (!env.CORS_ORIGINS) {
      warnings.push(
        "CORS_ORIGINS is not set in production; cross-origin access may be broader than intended",
      );
    }
  }

  if (env.NODE_ENV === "production" && !env.WEBHOOK_SECRET) {
    warnings.push(
      "WEBHOOK_SECRET not set — webhook verification is disabled",
    );
  }

  return { errors, warnings };
}

export const env = createNanoclawEnv(Bun.env);

const validation = validateNanoclawEnv(env);
if (validation.errors.length > 0) {
  throw new Error(
    `Nanoclaw environment misconfigured:\n${validation.errors.map((error) => `- ${error}`).join("\n")}`,
  );
}

if (validation.warnings.length > 0) {
  console.warn("⚠ Nanoclaw environment warnings:");
  for (const warning of validation.warnings) {
    console.warn(`  - ${warning}`);
  }
}
