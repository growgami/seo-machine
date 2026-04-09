import { treaty } from "@elysiajs/eden";

import { env } from "@/lib/env";

const headers: Record<string, string> = {};
if (env.NEXT_PUBLIC_API_AUTH_KEY) {
  headers.authorization = `Bearer ${env.NEXT_PUBLIC_API_AUTH_KEY}`;
}

// biome-ignore lint/suspicious/noExplicitAny: Eden Treaty doesn't expose typed dynamic routes
export const api = treaty(env.NEXT_PUBLIC_API_CLIENT_URL, {
  headers,
}) as any;
