import { createHash, createHmac } from "crypto";
import { timingSafeEqual as _timingSafeEqual } from "crypto";
import { Elysia } from "elysia";
import { env } from "../env";

const PUBLIC_PATHS = new Set(["/health"]);
const WS_TICKET_SECRET = process.env.WS_TICKET_SECRET || env.API_AUTH_KEY || "";

export const authMiddleware = new Elysia({ name: "auth" }).onBeforeHandle(
  { as: "global" },
  ({ headers, path, request, set }) => {
    if (PUBLIC_PATHS.has(path)) return;

    // In production, API_AUTH_KEY is required — reject all requests if missing
    if (!env.API_AUTH_KEY) {
      if (env.NODE_ENV === "production") {
        set.status = 503;
        return "Server misconfigured: auth key not set";
      }
      return;
    }

    // Check Bearer header, x-api-key header, or query param (for WebSocket upgrades)
    const authHeader = headers.authorization;
    const apiKey =
      (authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined) ??
      headers["x-api-key"] ??
      new URL(request.url).searchParams.get("token");

    if (!apiKey) {
      set.status = 401;
      return "Unauthorized";
    }

    // Try direct API key match first
    if (timingSafeEqual(apiKey, env.API_AUTH_KEY)) return;

    // Try WS ticket validation (format: userId:expiresAt:hmac)
    if (isValidWsTicket(apiKey)) return;

    set.status = 401;
    return "Unauthorized";
  },
);

function timingSafeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return _timingSafeEqual(ha, hb);
}

function isValidWsTicket(ticket: string): boolean {
  if (!WS_TICKET_SECRET) return false;

  const parts = ticket.split(":");
  if (parts.length !== 3) return false;

  const [userId, expiresAtStr, hmac] = parts;
  const expiresAt = Number(expiresAtStr);
  if (!userId || !Number.isFinite(expiresAt) || !hmac) return false;

  // Check expiry
  if (Date.now() > expiresAt) return false;

  // Verify HMAC
  const payload = `${userId}:${expiresAtStr}`;
  const expected = createHmac("sha256", WS_TICKET_SECRET)
    .update(payload)
    .digest("hex");

  return timingSafeEqual(hmac, expected);
}
