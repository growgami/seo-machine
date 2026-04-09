import { redis } from "bun";
import Mustache from "mustache";

import {
  type BrandConfig,
  formatBannedWordsList,
  formatRequiredTerminologyList,
} from "@seo-machine/brand-config";

import { getBrandConfig } from "../../../db/brand-config-reader";

/**
 * Redis key pattern for prompt templates
 * Now includes workflowId for per-workflow prompt isolation
 */
const PROMPT_KEY = (workflowId: string, stepNumber: number, variant: string) =>
  `article:${workflowId}:prompts:step:${stepNumber}:${variant}`;

/** TTL for prompt keys: 7 days (matches workflow data) */
const PROMPT_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Default variants for each step
 */
export const STEP_VARIANTS = {
  1: ["planner"],
  3: ["writing-plan"],
  4: ["writer"],
  5: ["assessment", "single-rubric-assessment"],
  6: ["extraction", "verification"],
} as const;

/**
 * Human-readable names for prompt variants
 */
export const VARIANT_NAMES: Record<string, string> = {
  planner: "Research Planner",
  "writing-plan": "Writing Plan Generator",
  writer: "Article Writer",
  assessment: "Quality Assessment",
  "single-rubric-assessment": "Single Rubric Assessment",
  extraction: "Fact Extraction",
  verification: "Fact Verification",
};

/**
 * Repository for managing per-workflow prompt templates with Mustache rendering.
 */
export const PromptRepository = {
  /**
   * Get a custom prompt template from Redis for a workflow
   * Returns null if no custom template exists
   */
  async get(
    workflowId: string,
    stepNumber: number,
    variant: string,
  ): Promise<string | null> {
    const key = PROMPT_KEY(workflowId, stepNumber, variant);
    const data = await redis.get(key);
    return data ? (data as string) : null;
  },

  /**
   * Save a custom prompt template to Redis for a workflow
   */
  async set(
    workflowId: string,
    stepNumber: number,
    template: string,
    variant: string,
  ): Promise<void> {
    const key = PROMPT_KEY(workflowId, stepNumber, variant);
    await redis.setex(key, PROMPT_TTL_SECONDS, template);
  },

  /**
   * Delete a custom prompt (reset to default)
   */
  async reset(
    workflowId: string,
    stepNumber: number,
    variant: string,
  ): Promise<void> {
    const key = PROMPT_KEY(workflowId, stepNumber, variant);
    await redis.del(key);
  },

  /**
   * Get custom template or fall back to default
   */
  async getOrDefault(
    workflowId: string,
    stepNumber: number,
    variant: string,
  ): Promise<string> {
    const custom = await this.get(workflowId, stepNumber, variant);
    if (custom) {
      return custom;
    }
    return getDefaultTemplate(stepNumber, variant);
  },

  /**
   * Render a template with variables using Mustache
   */
  render(template: string, variables: Record<string, unknown>): string {
    // Use {{{ }}} (triple mustache) behavior globally to prevent HTML-escaping
    // of markdown content. We convert {{ var }} to {{{ var }}} before rendering.
    const unescaped = template.replace(
      /\{\{([a-zA-Z_][a-zA-Z0-9_.]*)\}\}/g,
      "{{{$1}}}",
    );
    // Sanitize variable values to prevent Mustache delimiter injection
    const safeVars: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(variables)) {
      safeVars[k] =
        typeof v === "string"
          ? v.replace(/\{\{/g, "{ {").replace(/\}\}/g, "} }")
          : v;
    }
    return Mustache.render(unescaped, safeVars);
  },

  /**
   * Build the variable bag of brand-config-derived values that every prompt
   * template can reference. The keys here match the {{...}} placeholders
   * documented at the top of defaults.ts.
   */
  buildBrandVariables(brand: BrandConfig): Record<string, string | number> {
    return {
      brandName: brand.brandName,
      brandDescription: brand.brandDescription,
      brandVoice: brand.brandVoice,
      targetAudience: brand.targetAudience,
      mentalModelIdentity: brand.mentalModel.identity,
      mentalModelVoice: brand.mentalModel.voice,
      mentalModelAudience: brand.mentalModel.audience,
      bannedWordsList: formatBannedWordsList(brand.bannedWords),
      requiredTerminologyList: formatRequiredTerminologyList(
        brand.requiredTerminology,
      ),
      introP1MaxChars: brand.introFormula.p1MaxChars,
      introP2MaxChars: brand.introFormula.p2MaxChars,
      introP3MaxChars: brand.introFormula.p3MaxChars,
      introTakeawayCount: brand.introFormula.takeawayCount,
      introTakeawayMaxChars: brand.introFormula.takeawayMaxChars,
      sentenceMaxWords: brand.introFormula.sentenceMaxWords,
      paragraphMaxChars: brand.introFormula.paragraphMaxChars,
    };
  },

  /**
   * Render a template merging in the current brand-config variables on top of
   * the per-call variables. Use this from every step service so prompts pick
   * up the brand voice/voice/audience/banned-words/etc automatically.
   */
  async renderWithBrand(
    template: string,
    variables: Record<string, unknown>,
  ): Promise<string> {
    const brand = await getBrandConfig();
    const brandVars = this.buildBrandVariables(brand);
    return this.render(template, { ...brandVars, ...variables });
  },

  /**
   * Check if a custom template exists for a workflow
   */
  async isCustom(
    workflowId: string,
    stepNumber: number,
    variant: string,
  ): Promise<boolean> {
    const custom = await this.get(workflowId, stepNumber, variant);
    return custom !== null;
  },

  /**
   * Create default prompts for a workflow if they don't exist.
   * Called when metadata is saved.
   */
  async ensureDefaults(workflowId: string): Promise<void> {
    // Check all variants in parallel instead of sequential Redis round-trips
    const checks: Array<{ step: number; variant: string }> = [];
    for (const [step, variants] of Object.entries(STEP_VARIANTS)) {
      for (const variant of variants) {
        checks.push({ step: parseInt(step, 10), variant });
      }
    }

    const existing = await Promise.all(
      checks.map((c) => this.get(workflowId, c.step, c.variant)),
    );

    // Set missing defaults in parallel
    const toSet = checks.filter((_, i) => !existing[i]);
    if (toSet.length > 0) {
      await Promise.all(
        toSet.map((c) =>
          this.set(
            workflowId,
            c.step,
            getDefaultTemplate(c.step, c.variant),
            c.variant,
          ),
        ),
      );
    }
  },

  /**
   * Get all prompts for a step
   */
  async getForStep(
    workflowId: string,
    stepNumber: number,
  ): Promise<Array<{ variant: string; name: string; content: string }>> {
    const variants = STEP_VARIANTS[stepNumber as keyof typeof STEP_VARIANTS];
    if (!variants) return [];

    const prompts = [];
    for (const variant of variants) {
      const content = await this.getOrDefault(workflowId, stepNumber, variant);
      prompts.push({
        variant,
        name: VARIANT_NAMES[variant] || variant,
        content,
      });
    }
    return prompts;
  },
};

// Import default templates
import {
  ARTICLE_WRITER_TEMPLATE,
  ARTICLE_WRITER_VARIABLES,
  ASSESSMENT_TEMPLATE,
  ASSESSMENT_VARIABLES,
  FACT_EXTRACTION_TEMPLATE,
  FACT_EXTRACTION_VARIABLES,
  FACT_VERIFICATION_TEMPLATE,
  FACT_VERIFICATION_VARIABLES,
  PLANNER_TEMPLATE,
  PLANNER_VARIABLES,
  SINGLE_RUBRIC_ASSESSMENT_TEMPLATE,
  SINGLE_RUBRIC_ASSESSMENT_VARIABLES,
  WRITING_PLAN_TEMPLATE,
  WRITING_PLAN_VARIABLES,
} from "./defaults";

/**
 * Get the default template for a step/variant
 */
export function getDefaultTemplate(
  stepNumber: number,
  variant: string,
): string {
  const key = `${stepNumber}:${variant}`;
  switch (key) {
    case "1:planner":
      return PLANNER_TEMPLATE;
    case "3:writing-plan":
      return WRITING_PLAN_TEMPLATE;
    case "4:writer":
      return ARTICLE_WRITER_TEMPLATE;
    case "5:assessment":
      return ASSESSMENT_TEMPLATE;
    case "5:single-rubric-assessment":
      return SINGLE_RUBRIC_ASSESSMENT_TEMPLATE;
    case "6:extraction":
      return FACT_EXTRACTION_TEMPLATE;
    case "6:verification":
      return FACT_VERIFICATION_TEMPLATE;
    default:
      throw new Error(
        `Unknown prompt template: step ${stepNumber}, variant ${variant}`,
      );
  }
}

/**
 * Get the list of available variables for a step/variant
 */
export function getVariablesList(
  stepNumber: number,
  variant: string,
): string[] {
  const key = `${stepNumber}:${variant}`;
  switch (key) {
    case "1:planner":
      return PLANNER_VARIABLES;
    case "3:writing-plan":
      return WRITING_PLAN_VARIABLES;
    case "4:writer":
      return ARTICLE_WRITER_VARIABLES;
    case "5:assessment":
      return ASSESSMENT_VARIABLES;
    case "5:single-rubric-assessment":
      return SINGLE_RUBRIC_ASSESSMENT_VARIABLES;
    case "6:extraction":
      return FACT_EXTRACTION_VARIABLES;
    case "6:verification":
      return FACT_VERIFICATION_VARIABLES;
    default:
      return [];
  }
}
