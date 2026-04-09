import { Elysia } from "elysia";

import {
  getBrandConfig,
  getBrandConfigCacheAge,
  invalidateBrandConfig,
} from "../db/brand-config-reader";

/**
 * Brand-config routes.
 *
 *  - GET  /brand-config             returns the current cached brand config
 *  - POST /brand-config/invalidate  clears the cache (call after admin save)
 *
 * Both are guarded by the existing API auth layer (authMiddleware) so only
 * the web app and authorised bots can read or invalidate.
 */
export const brandConfigController = new Elysia({ prefix: "/brand-config" })
  .get("/", async () => {
    const brand = await getBrandConfig();
    return {
      brand,
      cacheAgeMs: getBrandConfigCacheAge(),
    };
  })
  .post("/invalidate", () => {
    invalidateBrandConfig();
    return { ok: true };
  });
