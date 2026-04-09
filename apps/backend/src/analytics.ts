import { PostHog } from "posthog-node";

const POSTHOG_KEY = process.env.POSTHOG_KEY ?? "";
const POSTHOG_HOST = process.env.POSTHOG_HOST ?? "https://us.i.posthog.com";

let _client: PostHog | null = null;

function getClient(): PostHog | null {
  if (!POSTHOG_KEY) return null;
  if (!_client) {
    _client = new PostHog(POSTHOG_KEY, {
      host: POSTHOG_HOST,
      flushAt: 20,
      flushInterval: 10_000,
    });
  }
  return _client;
}

export function track(event: string, properties?: Record<string, unknown>) {
  const client = getClient();
  if (!client) return;
  client.capture({
    distinctId: `seo-${process.env.HOSTNAME ?? "local"}`,
    event,
    properties,
  });
}

export async function shutdownPostHog() {
  if (_client) await _client.shutdown();
}
