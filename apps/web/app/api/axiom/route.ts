import { createProxyRouteHandler } from "@axiomhq/nextjs";

import { logger } from "@/lib/logger/server";

export const POST = createProxyRouteHandler(logger);
