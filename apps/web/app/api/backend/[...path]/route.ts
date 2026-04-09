import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_CLIENT_URL || "http://localhost:3050";
const API_KEY = process.env.API_AUTH_KEY || "";

async function proxyRequest(request: NextRequest) {
  const url = new URL(request.url);
  const backendPath = url.pathname.replace(/^\/api\/backend/, "");
  const target = `${API_URL}${backendPath}${url.search}`;

  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("connection");
  headers.delete("cookie");
  if (API_KEY) {
    headers.set("Authorization", `Bearer ${API_KEY}`);
  }

  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body:
        request.method !== "GET" && request.method !== "HEAD"
          ? await request.arrayBuffer()
          : undefined,
    });

    const responseHeaders = new Headers(response.headers);
    responseHeaders.delete("transfer-encoding");

    return new NextResponse(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("[api/backend proxy] Error:", error);
    return NextResponse.json({ error: "Backend unavailable" }, { status: 502 });
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
