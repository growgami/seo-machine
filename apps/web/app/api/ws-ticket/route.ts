import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  isValidSimpleAuthToken,
  SIMPLE_AUTH_COOKIE,
} from "@/lib/auth/simple-auth";

import crypto from "node:crypto";

const API_URL = process.env.API_CLIENT_URL || "http://localhost:3050";
const API_KEY = process.env.API_AUTH_KEY || "";
const TICKET_SECRET = process.env.WS_TICKET_SECRET || API_KEY;

function generateTicket(userId: string): string {
  const expiresAt = Date.now() + 60_000; // 60-second TTL
  const payload = `${userId}:${expiresAt}`;
  const hmac = crypto
    .createHmac("sha256", TICKET_SECRET)
    .update(payload)
    .digest("hex");
  return `${payload}:${hmac}`;
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SIMPLE_AUTH_COOKIE)?.value;

  if (!token || !isValidSimpleAuthToken(token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Issue a short-lived signed ticket instead of the permanent API key
  const ticket = generateTicket(token);

  return NextResponse.json({
    wsUrl: API_URL.replace(/^http/, "ws"),
    token: ticket,
  });
}
