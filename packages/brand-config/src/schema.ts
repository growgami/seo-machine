import { z } from "zod";
import type { BrandConfig } from "./types";

export const requiredTermSchema = z.object({
  term: z.string().min(1),
  note: z.string().optional(),
});

export const schemaOrgOrgSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  logo: z.string().url(),
  sameAs: z.array(z.string().url()).optional(),
});

export const introFormulaSchema = z.object({
  p1MaxChars: z.number().int().positive(),
  p2MaxChars: z.number().int().positive(),
  p3MaxChars: z.number().int().positive(),
  takeawayCount: z.number().int().nonnegative(),
  takeawayMaxChars: z.number().int().positive(),
  sentenceMaxWords: z.number().int().positive(),
  paragraphMaxChars: z.number().int().positive(),
});

export const rubricWeightsSchema = z.object({
  brief_fidelity: z.number().nonnegative(),
  editorial_compliance: z.number().nonnegative(),
  audience_comprehension: z.number().nonnegative(),
  brand_voice: z.number().nonnegative(),
  seo_technical: z.number().nonnegative(),
});

export const mentalModelSchema = z.object({
  identity: z.string(),
  voice: z.string(),
  audience: z.string(),
});

export const brandConfigSchema = z.object({
  id: z.string().min(1).default("default"),
  brandName: z.string().min(1),
  brandUrl: z.string().url(),
  brandDescription: z.string(),
  brandVoice: z.string(),
  targetAudience: z.string(),
  editorialGuidelines: z.string(),
  mentalModel: mentalModelSchema,
  bannedWords: z.array(z.string()),
  requiredTerminology: z.array(requiredTermSchema),
  schemaOrgOrg: schemaOrgOrgSchema,
  publisherPathTemplate: z.string().min(1),
  defaultAuthor: z.string(),
  defaultTopics: z.array(z.string()),
  introFormula: introFormulaSchema,
  rubricWeights: rubricWeightsSchema,
  updatedAt: z.coerce.date(),
  updatedBy: z.string(),
}) satisfies z.ZodType<BrandConfig>;

/**
 * The public-writeable brand config — everything except the audit fields,
 * which the server fills in. Use this for form submissions and API writes.
 */
export const brandConfigInputSchema = brandConfigSchema.omit({
  updatedAt: true,
  updatedBy: true,
  id: true,
});

export type BrandConfigInput = z.infer<typeof brandConfigInputSchema>;

/**
 * Parse and validate an unknown payload into a BrandConfig. Throws on
 * validation failure.
 */
export function parseBrandConfig(input: unknown): BrandConfig {
  return brandConfigSchema.parse(input);
}

/**
 * Safe parse — returns success/error result instead of throwing.
 */
export function safeParseBrandConfig(input: unknown) {
  return brandConfigSchema.safeParse(input);
}
