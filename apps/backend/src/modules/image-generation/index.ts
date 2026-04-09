import Elysia, { t } from "elysia";

import { ImageGenerationWS } from "./connections";
import { ImageGenerationRepository } from "./db";
import {
  imageGenerationWorkflowMessage,
  imageGenerationWorkflowStatus,
  imageGenerationWorkflowStep,
} from "./model";
import { ImageGenerationService } from "./service";

export const imageGenerationController = new Elysia({
  prefix: "/image-generation",
})
  // Save metadata
  .post(
    "/metadata/:workflowId",
    async ({ params, body }) => {
      await ImageGenerationRepository.setMetadata(params.workflowId, {
        title: body.title,
        description: body.description,
        variationCount: body.variationCount,
        imagesPerDescription: body.imagesPerDescription,
        userId: body.userId,
      });
      return { success: true };
    },
    {
      params: t.Object({
        workflowId: t.String(),
      }),
      body: t.Object({
        title: t.String(),
        description: t.String(),
        variationCount: t.Number(),
        imagesPerDescription: t.Number(),
        userId: t.Optional(t.String()),
      }),
    },
  )

  // WebSocket endpoint for workflow
  .ws("/workflow", {
    body: imageGenerationWorkflowMessage,
    response: t.Union([
      imageGenerationWorkflowStep,
      imageGenerationWorkflowStatus,
      // V1 envelope format for streaming events
      t.Object({
        v: t.Literal(1),
        type: t.String(),
        payload: t.Unknown(),
      }),
    ]),
    open(ws) {
      (ws as unknown as { workflowId?: string }).workflowId = undefined;
    },
    close(ws) {
      const workflowId = (ws as unknown as { workflowId?: string }).workflowId;
      if (workflowId) {
        ImageGenerationWS.remove(workflowId, ws);
      }
    },
    async message(ws, { workflowId, command, params }) {
      (ws as unknown as { workflowId?: string }).workflowId = workflowId;

      switch (command) {
        case "connect": {
          ImageGenerationWS.add(workflowId, ws);
          const status =
            await ImageGenerationRepository.getOrInitStatus(workflowId);
          ws.send(status);
          break;
        }
        case "start": {
          ImageGenerationWS.add(workflowId, ws);
          console.log(
            "[ImageGen:WS:start] Received metadata:",
            JSON.stringify(params?.metadata, null, 2),
          );
          try {
            await ImageGenerationService.generateImages(workflowId, {
              metadata: params?.metadata,
            });
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Workflow failed";
            console.error("Image generation workflow ended:", message);
            ws.send({
              workflowId,
              step: 0,
              status: "error",
              stepName: "",
              message,
            });
          }
          break;
        }
        case "stop": {
          const cancelled = ImageGenerationService.cancelWorkflow(workflowId);
          if (cancelled) {
            await ImageGenerationRepository.setWorkflowStatus(
              workflowId,
              "cancelled",
            );
            ws.send({
              workflowId,
              step: 0,
              status: "cancelled",
              stepName: "",
              message: "Workflow cancelled by user",
            });
          }
          break;
        }
      }
    },
  })

  // Get workflow status
  .get("/status/:workflowId", async ({ params: { workflowId } }) => {
    return ImageGenerationRepository.getOrInitStatus(workflowId);
  })

  // Get step data
  .get(
    "/data/:workflowId/step/:step",
    async ({ params: { workflowId, step } }) => {
      try {
        return ImageGenerationRepository.getStepData(workflowId, Number(step));
      } catch (error) {
        console.error("Failed to get step data:", error);
        return null;
      }
    },
  );
