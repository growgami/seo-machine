"use client";

import { ConsoleTransport, Logger, ProxyTransport } from "@axiomhq/logging";
import { createUseLogger, createWebVitalsComponent } from "@axiomhq/react";

const isAxiomEnabled =
  process.env.NEXT_PUBLIC_PREVIEW_MODE !== "true" &&
  process.env.NEXT_PUBLIC_AXIOM_TOKEN &&
  process.env.NEXT_PUBLIC_AXIOM_TOKEN !== "placeholder" &&
  process.env.NEXT_PUBLIC_AXIOM_DATASET &&
  process.env.NEXT_PUBLIC_AXIOM_DATASET !== "placeholder";

const logger = new Logger({
  transports: isAxiomEnabled
    ? [new ProxyTransport({ url: "/api/axiom", autoFlush: true })]
    : [new ConsoleTransport({ logLevel: "error" })],
});

const useLogger = createUseLogger(logger);
const WebVitals = createWebVitalsComponent(logger);

export { useLogger, WebVitals };
