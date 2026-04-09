import Elysia, { t } from "elysia";

import {
  getDefaultTemplate,
  getVariablesList,
  PromptRepository,
  STEP_VARIANTS,
  VARIANT_NAMES,
} from ".";

/**
 * API controller for per-workflow prompt template management.
 * All routes require workflowId for per-workflow isolation.
 */
export const promptController = new Elysia({ prefix: "/prompts" })
  /**
   * GET /prompts/:step/:variant?workflowId=xxx
   * Get prompt template (custom or default)
   */
  .get(
    "/:step/:variant",
    async ({ params, query }) => {
      const stepNumber = parseInt(params.step, 10);
      const { variant } = params;
      const { workflowId } = query;

      const isCustom = await PromptRepository.isCustom(
        workflowId,
        stepNumber,
        variant,
      );
      const template = await PromptRepository.getOrDefault(
        workflowId,
        stepNumber,
        variant,
      );
      const variables = getVariablesList(stepNumber, variant);

      return {
        template,
        variables,
        isCustom,
        stepNumber,
        variant,
        name: VARIANT_NAMES[variant] || variant,
      };
    },
    {
      params: t.Object({
        step: t.String(),
        variant: t.String(),
      }),
      query: t.Object({
        workflowId: t.String(),
      }),
    },
  )

  /**
   * GET /prompts/step/:step?workflowId=xxx
   * Get all prompts for a step
   */
  .get(
    "/step/:step",
    async ({ params, query }) => {
      const stepNumber = parseInt(params.step, 10);
      const { workflowId } = query;

      const prompts = await PromptRepository.getForStep(workflowId, stepNumber);
      return { prompts };
    },
    {
      params: t.Object({
        step: t.String(),
      }),
      query: t.Object({
        workflowId: t.String(),
      }),
    },
  )

  /**
   * PUT /prompts/:step/:variant
   * Save custom prompt template
   */
  .put(
    "/:step/:variant",
    async ({ params, body }) => {
      const stepNumber = parseInt(params.step, 10);
      const { variant } = params;

      await PromptRepository.set(
        body.workflowId,
        stepNumber,
        body.template,
        variant,
      );

      return { success: true };
    },
    {
      params: t.Object({
        step: t.String(),
        variant: t.String(),
      }),
      body: t.Object({
        workflowId: t.String(),
        template: t.String(),
      }),
    },
  )

  /**
   * DELETE /prompts/:step/:variant?workflowId=xxx
   * Reset prompt to default (removes custom template)
   */
  .delete(
    "/:step/:variant",
    async ({ params, query }) => {
      const stepNumber = parseInt(params.step, 10);
      const { variant } = params;
      const { workflowId } = query;

      await PromptRepository.reset(workflowId, stepNumber, variant);
      const defaultTemplate = getDefaultTemplate(stepNumber, variant);

      return {
        success: true,
        template: defaultTemplate,
      };
    },
    {
      params: t.Object({
        step: t.String(),
        variant: t.String(),
      }),
      query: t.Object({
        workflowId: t.String(),
      }),
    },
  )

  /**
   * POST /prompts/preview
   * Preview rendered prompt with sample variables
   */
  .post(
    "/preview",
    async ({ body }) => {
      const rendered = await PromptRepository.renderWithBrand(body.template, body.variables);
      return { rendered };
    },
    {
      body: t.Object({
        template: t.String(),
        variables: t.Record(t.String(), t.Unknown()),
      }),
    },
  )

  /**
   * GET /prompts/variants/:step
   * Get available variants for a step
   */
  .get(
    "/variants/:step",
    async ({ params }) => {
      const stepNumber = parseInt(params.step, 10);
      const variants =
        STEP_VARIANTS[stepNumber as keyof typeof STEP_VARIANTS] ?? [];
      return {
        variants: [...variants].map((v) => ({
          id: v,
          name: VARIANT_NAMES[v] || v,
        })),
      };
    },
    {
      params: t.Object({
        step: t.String(),
      }),
    },
  );
