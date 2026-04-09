import { AxiomJSTransport, ConsoleTransport, Logger } from "@axiomhq/logging";
import { createAxiomRouteHandler, nextJsFormatters } from "@axiomhq/nextjs";

import axiomClient from "@/lib/logger/axiom";

import { env } from "../env";

const isAxiomEnabled =
  process.env.NEXT_PUBLIC_PREVIEW_MODE !== "true" &&
  env.NEXT_PUBLIC_AXIOM_TOKEN !== "placeholder" &&
  env.NEXT_PUBLIC_AXIOM_DATASET !== "placeholder";

export const logger = new Logger({
  transports: isAxiomEnabled
    ? [
        new AxiomJSTransport({
          axiom: axiomClient,
          dataset: env.NEXT_PUBLIC_AXIOM_DATASET,
        }),
      ]
    : [new ConsoleTransport({ logLevel: "error" })],
  formatters: nextJsFormatters,
});

export const withAxiom = createAxiomRouteHandler(logger);
