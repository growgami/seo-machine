export type {
  BrandConfig,
  IntroFormula,
  MentalModel,
  RequiredTerm,
  RubricWeights,
  SchemaOrgOrganization,
} from "./types";

export {
  brandConfigInputSchema,
  brandConfigSchema,
  introFormulaSchema,
  mentalModelSchema,
  parseBrandConfig,
  requiredTermSchema,
  rubricWeightsSchema,
  safeParseBrandConfig,
  schemaOrgOrgSchema,
  type BrandConfigInput,
} from "./schema";

export { DEFAULT_BRAND_CONFIG, DEFAULT_EDITORIAL_GUIDELINES } from "./defaults";

/**
 * Format the required terminology list as a single human-readable line for
 * injection into prompts: 'onchain (one word, lowercase), USD₮ (stylized T)'.
 */
export function formatRequiredTerminologyList(
  terms: { term: string; note?: string }[],
): string {
  if (terms.length === 0) return "(none specified)";
  return terms
    .map((t) => (t.note ? `${t.term} (${t.note})` : t.term))
    .join(", ");
}

/**
 * Format the banned-words array for prompt injection: '"X", "Y", "Z"'.
 */
export function formatBannedWordsList(words: string[]): string {
  if (words.length === 0) return "(none specified)";
  return words.map((w) => `"${w}"`).join(", ");
}
