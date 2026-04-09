import { createOnRequestError } from "@axiomhq/nextjs";

import { logger } from "@/lib/logger/server";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
}

const axiomOnRequestError = createOnRequestError(logger);

export const onRequestError = async (...args: unknown[]) => {
  const Sentry = await import("@sentry/nextjs");
  (Sentry.captureRequestError as (...a: unknown[]) => void)(...args);
  return axiomOnRequestError(
    ...(args as Parameters<typeof axiomOnRequestError>),
  );
};
