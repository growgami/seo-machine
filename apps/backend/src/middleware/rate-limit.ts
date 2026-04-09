import { redis } from "bun";
import { Elysia } from "elysia";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

const defaults: RateLimitConfig = {
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: "rl",
};

export const rateLimitMiddleware = (config?: Partial<RateLimitConfig>) => {
  const { windowMs, maxRequests, keyPrefix } = { ...defaults, ...config };
  const windowSec = Math.ceil(windowMs / 1000);

  return new Elysia({ name: "rate-limit" }).onBeforeHandle(
    { as: "global" },
    async ({ headers, path, set }) => {
      // Skip health check
      if (path === "/health") return;

      const ip =
        headers["x-forwarded-for"]?.split(",")[0]?.trim() ??
        headers["x-real-ip"] ??
        "unknown";

      const key = `${keyPrefix}:${ip}:${Math.floor(Date.now() / windowMs)}`;

      try {
        const count = await redis.incr(key);
        // Always set expire — idempotent, handles crash-between-calls case
        await redis.expire(key, windowSec + 1);

        set.headers["X-RateLimit-Limit"] = String(maxRequests);
        set.headers["X-RateLimit-Remaining"] = String(
          Math.max(0, maxRequests - count),
        );

        if (count > maxRequests) {
          set.status = 429;
          set.headers["Retry-After"] = String(windowSec);
          return "Too many requests";
        }
      } catch {
        // If Redis is down, allow the request through
      }
    },
  );
};
