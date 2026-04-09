import Elysia, { t } from "elysia";

import { FactCheckerWS } from "./connections";
import { StandaloneFactCheckerService } from "./service";

export const factCheckerController = new Elysia({ prefix: "/fact-checker" })
  .ws("/run", {
    body: t.Object({
      runId: t.String(),
      command: t.Union([
        t.Literal("start"),
        t.Literal("connect"),
        t.Literal("stop"),
      ]),
      params: t.Optional(
        t.Object({
          articleContent: t.String(),
          title: t.String(),
        }),
      ),
    }),
    open(ws) {
      // Store runId on ws object for cleanup in close handler
      (ws as unknown as { runId?: string }).runId = undefined;
    },
    close(ws) {
      const runId = (ws as unknown as { runId?: string }).runId;
      if (runId) {
        FactCheckerWS.remove(runId, ws);
      }
    },
    message(ws, { runId, command, params }) {
      // Store runId on ws for cleanup on close
      (ws as unknown as { runId?: string }).runId = runId;

      switch (command) {
        case "start": {
          FactCheckerWS.add(runId, ws);
          FactCheckerWS.registerRun(runId);
          const abortSignal = FactCheckerWS.getAbortSignal(runId);

          // Fire and forget -- service broadcasts results via FactCheckerWS
          StandaloneFactCheckerService.run(
            runId,
            params?.articleContent ?? "",
            params?.title ?? "",
            abortSignal,
          ).catch((error) => {
            console.error(`[fact-checker] Run ${runId} failed:`, error);
          });
          break;
        }
        case "connect": {
          FactCheckerWS.add(runId, ws);
          break;
        }
        case "stop": {
          const cancelled = FactCheckerWS.abort(runId);
          if (cancelled) {
            console.log(`[fact-checker] Run ${runId} cancelled by user`);
          }
          break;
        }
      }
    },
  })
  .get("/connections", () => {
    return FactCheckerWS.stats();
  })
  .get(
    "/run/:id/status",
    ({ params: { id } }) => {
      return {
        runId: id,
        active: FactCheckerWS.isRunning(id),
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    },
  );
