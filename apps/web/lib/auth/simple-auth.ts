import { createHash, timingSafeEqual } from "node:crypto";
import type { User } from "./types";

export const SIMPLE_AUTH_COOKIE = "seo_simple_auth";
const SIMPLE_AUTH_EMAIL =
  process.env.SIMPLE_AUTH_EMAIL || "preview@example.com";
const SIMPLE_AUTH_PASSWORD =
  process.env.SIMPLE_AUTH_PASSWORD || "change-me-in-env";
const SIMPLE_AUTH_TOKEN =
  process.env.SIMPLE_AUTH_TOKEN || "change-me-in-env-token";

/**
 * Validate that SIMPLE_AUTH_* env vars are non-default in production.
 * Called lazily on first auth check — NOT at module load time — so that
 * `next build` (which sets NODE_ENV=production) can import this module
 * without crashing.
 */
let _prodValidated = false;
function validateProdAuth() {
  if (_prodValidated || process.env.NODE_ENV !== "production") return;
  _prodValidated = true;
  const defaults: Record<string, string> = {
    SIMPLE_AUTH_EMAIL: "preview@example.com",
    SIMPLE_AUTH_PASSWORD: "change-me-in-env",
    SIMPLE_AUTH_TOKEN: "change-me-in-env-token",
  };
  const missing = Object.entries(defaults)
    .filter(([key, def]) => !process.env[key] || process.env[key] === def)
    .map(([key]) => key);
  if (missing.length > 0) {
    throw new Error(
      `[simple-auth] Production requires these env vars to be set to non-default values: ${missing.join(", ")}`,
    );
  }
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function isValidSimpleAuth(email: string, password: string) {
  validateProdAuth();
  return (
    email.trim().toLowerCase() === SIMPLE_AUTH_EMAIL &&
    safeEqual(password, SIMPLE_AUTH_PASSWORD)
  );
}

export function isValidSimpleAuthToken(token?: string | null) {
  validateProdAuth();
  if (!token) return false;
  return safeEqual(token, SIMPLE_AUTH_TOKEN);
}

export function getSimpleAuthToken() {
  return SIMPLE_AUTH_TOKEN;
}

export function getSimpleAuthUser(): User {
  const now = new Date();
  return {
    id: "simple-auth-default",
    email: SIMPLE_AUTH_EMAIL,
    name: "Admin",
    emailVerified: true,
    image: null,
    role: "admin",
    createdAt: now,
    updatedAt: now,
  };
}
