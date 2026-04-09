import Elysia, { t } from "elysia";

import { CONTEXT_ENABLED_STEPS, type ContextFile, ContextRepository } from ".";

// Matches the SAFE_PARAM pattern used for path params in the parent controller
const safeWorkflowId = t.String({ pattern: "^[a-zA-Z0-9_\\-:.]{1,128}$" });

/**
 * API controller for context file management.
 * All routes require workflowId for per-workflow context file isolation.
 */
export const contextController = new Elysia({ prefix: "/context" })
  /**
   * GET /context/global?workflowId=xxx
   * Get all global context files for a workflow
   */
  .get(
    "/global",
    async ({ query }) => {
      const files = await ContextRepository.getGlobal(query.workflowId);
      return { files };
    },
    {
      query: t.Object({
        workflowId: safeWorkflowId,
      }),
    },
  )

  /**
   * GET /context/step/:step?workflowId=xxx
   * Get step-specific context files only
   */
  .get(
    "/step/:step",
    async ({ params, query }) => {
      const stepNumber = parseInt(params.step, 10);
      const files = await ContextRepository.getStepSpecific(
        query.workflowId,
        stepNumber,
      );
      return { files };
    },
    {
      params: t.Object({
        step: t.String(),
      }),
      query: t.Object({
        workflowId: safeWorkflowId,
      }),
    },
  )

  /**
   * GET /context/for-step/:step?workflowId=xxx
   * Get all context files applicable to a step (global + step-specific)
   */
  .get(
    "/for-step/:step",
    async ({ params, query }) => {
      const stepNumber = parseInt(params.step, 10);
      const files = await ContextRepository.getForStep(
        query.workflowId,
        stepNumber,
      );
      return { files };
    },
    {
      params: t.Object({
        step: t.String(),
      }),
      query: t.Object({
        workflowId: safeWorkflowId,
      }),
    },
  )

  /**
   * GET /context/:scope/:id?workflowId=xxx
   * Get single context file
   */
  .get(
    "/:scope/:id",
    async ({ params, query }) => {
      const scope =
        params.scope === "global" ? "global" : parseInt(params.scope, 10);
      if (typeof scope === "number" && Number.isNaN(scope)) {
        return { error: "Invalid scope — must be 'global' or a step number" };
      }
      const file = await ContextRepository.get(
        query.workflowId,
        scope,
        params.id,
      );

      if (!file) {
        return { error: "Context file not found" };
      }

      return { file };
    },
    {
      params: t.Object({
        scope: t.String(),
        id: t.String(),
      }),
      query: t.Object({
        workflowId: safeWorkflowId,
      }),
    },
  )

  /**
   * POST /context
   * Create new context file
   */
  .post(
    "/",
    async ({ body }) => {
      const scope =
        body.scope === "global" ? "global" : parseInt(body.scope, 10);

      const file: ContextFile = {
        id: body.id || `ctx_${Date.now()}`,
        name: body.name,
        content: body.content,
        scope,
        isDefault: false,
      };

      await ContextRepository.set(body.workflowId, file);
      return { success: true, file };
    },
    {
      body: t.Object({
        workflowId: safeWorkflowId,
        id: t.Optional(t.String()),
        name: t.String(),
        content: t.String(),
        scope: t.String(), // "global" or step number as string
      }),
    },
  )

  /**
   * PUT /context/:scope/:id
   * Update context file content
   */
  .put(
    "/:scope/:id",
    async ({ params, body }) => {
      const scope =
        params.scope === "global" ? "global" : parseInt(params.scope, 10);
      const existing = await ContextRepository.get(
        body.workflowId,
        scope,
        params.id,
      );

      if (!existing) {
        return { error: "Context file not found" };
      }

      const updated: ContextFile = {
        ...existing,
        name: body.name ?? existing.name,
        content: body.content ?? existing.content,
      };

      await ContextRepository.set(body.workflowId, updated);
      return { success: true, file: updated };
    },
    {
      params: t.Object({
        scope: t.String(),
        id: t.String(),
      }),
      body: t.Object({
        workflowId: safeWorkflowId,
        name: t.Optional(t.String()),
        content: t.Optional(t.String()),
      }),
    },
  )

  /**
   * DELETE /context/:scope/:id?workflowId=xxx
   * Delete context file (unless it's a default)
   */
  .delete(
    "/:scope/:id",
    async ({ params, query }) => {
      const scope =
        params.scope === "global" ? "global" : parseInt(params.scope, 10);
      const existing = await ContextRepository.get(
        query.workflowId,
        scope,
        params.id,
      );

      if (!existing) {
        return { error: "Context file not found" };
      }

      if (existing.isDefault) {
        return { error: "Cannot delete default context files" };
      }

      await ContextRepository.delete(query.workflowId, scope, params.id);
      return { success: true };
    },
    {
      params: t.Object({
        scope: t.String(),
        id: t.String(),
      }),
      query: t.Object({
        workflowId: safeWorkflowId,
      }),
    },
  )

  /**
   * GET /context/steps
   * Get list of steps that support context files
   */
  .get("/steps", () => {
    return { steps: [...CONTEXT_ENABLED_STEPS] };
  });
