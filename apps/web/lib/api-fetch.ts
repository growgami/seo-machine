import { env } from "@/lib/env";

const API_URL = env.NEXT_PUBLIC_API_CLIENT_URL;

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (env.NEXT_PUBLIC_API_AUTH_KEY) {
    headers.set("Authorization", `Bearer ${env.NEXT_PUBLIC_API_AUTH_KEY}`);
  }
  return fetch(`${API_URL}${path}`, { ...init, headers });
}
