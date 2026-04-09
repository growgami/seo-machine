import type { BrandConfig } from "@seo-machine/brand-config";

import {
  formatBannedWordsList,
  formatRequiredTerminologyList,
} from "@seo-machine/brand-config";

import type { RubricCategory, RubricItem } from "./model";

/**
 * Default category weights. Brand config can override per-category via
 * `brand.rubricWeights`.
 */
export const DEFAULT_CATEGORY_WEIGHTS: Record<RubricCategory, number> = {
  brief_fidelity: 3,
  editorial_compliance: 3,
  audience_comprehension: 2,
  brand_voice: 2,
  seo_technical: 1,
};

export function getCategoryWeights(
  brand?: BrandConfig | null,
): Record<RubricCategory, number> {
  if (!brand) return DEFAULT_CATEGORY_WEIGHTS;
  return {
    brief_fidelity: brand.rubricWeights.brief_fidelity,
    editorial_compliance: brand.rubricWeights.editorial_compliance,
    audience_comprehension: brand.rubricWeights.audience_comprehension,
    brand_voice: brand.rubricWeights.brand_voice,
    seo_technical: brand.rubricWeights.seo_technical,
  };
}

/**
 * Build the 13-item rubric, parameterised on the brand config so the prose
 * descriptions reference the brand's actual audience, banned words, and
 * required terminology.
 */
export function buildRubric(brand?: BrandConfig | null): RubricItem[] {
  const weights = getCategoryWeights(brand);
  const audience = brand?.targetAudience ?? "the target audience";
  const bannedList = brand
    ? formatBannedWordsList(brand.bannedWords)
    : "(brand banned words)";
  const requiredList = brand
    ? formatRequiredTerminologyList(brand.requiredTerminology)
    : "(brand-required terminology)";
  const intro = brand?.introFormula;
  const p1 = intro?.p1MaxChars ?? 200;
  const p2 = intro?.p2MaxChars ?? 300;
  const p3 = intro?.p3MaxChars ?? 250;
  const sentenceWords = intro?.sentenceMaxWords ?? 22;
  const paragraphChars = intro?.paragraphMaxChars ?? 300;

  return [
    // ==================================================================
    // BRIEF FIDELITY - Did the model follow the writing plan?
    // ==================================================================
    {
      id: "brief_1",
      category: "brief_fidelity",
      criterion: "Structure Match",
      description:
        "Article follows writing plan headers exactly (H2s, H3s in correct order with matching titles)",
      weight: weights.brief_fidelity,
      maxPoints: 10,
    },
    {
      id: "brief_2",
      category: "brief_fidelity",
      criterion: "Word Count Fidelity",
      description:
        "Article length is within target word count range (check against wordCountMin - wordCountMax)",
      weight: weights.brief_fidelity,
      maxPoints: 10,
    },
    {
      id: "brief_3",
      category: "brief_fidelity",
      criterion: "Content Completeness",
      description:
        "All topics and points from writing plan are covered without significant gaps or omissions",
      weight: weights.brief_fidelity,
      maxPoints: 10,
    },

    // ==================================================================
    // EDITORIAL COMPLIANCE - house formatting rules
    // ==================================================================
    {
      id: "edit_1",
      category: "editorial_compliance",
      criterion: "Intro Formula",
      description: `P1: Hook (<${p1} chars, no bold), P2: Answer (<${p2} chars, ALL bold), P3: Map (<${p3} chars, no bold), then Key Takeaways section`,
      weight: weights.editorial_compliance,
      maxPoints: 10,
    },
    {
      id: "edit_2",
      category: "editorial_compliance",
      criterion: "Bold Threading (Skim Test)",
      description:
        "Reading ONLY the bolded sentences gives an accurate understanding of the entire article",
      weight: weights.editorial_compliance,
      maxPoints: 10,
    },
    {
      id: "edit_3",
      category: "editorial_compliance",
      criterion: "Micro-Paragraph Rule",
      description: `ALL body paragraphs are under ${paragraphChars} characters; no walls of text`,
      weight: weights.editorial_compliance,
      maxPoints: 10,
    },
    {
      id: "edit_4",
      category: "editorial_compliance",
      criterion: "Banned Words Clean",
      description: `Score 0 if ANY banned words appear: ${bannedList}. Score 10 if clean.`,
      weight: weights.editorial_compliance,
      maxPoints: 10,
    },

    // ==================================================================
    // AUDIENCE COMPREHENSION - Will target audience understand?
    // ==================================================================
    {
      id: "aud_1",
      category: "audience_comprehension",
      criterion: "Target Audience Clarity",
      description: `A reader matching the target audience (${audience}) would understand this article without specialised expertise`,
      weight: weights.audience_comprehension,
      maxPoints: 10,
    },
    {
      id: "aud_2",
      category: "audience_comprehension",
      criterion: "Key Takeaways Accuracy",
      description:
        "The 3 key takeaways accurately summarize the ENTIRE article — no critical information missing from takeaways",
      weight: weights.audience_comprehension,
      maxPoints: 10,
    },
    {
      id: "aud_3",
      category: "audience_comprehension",
      criterion: "Technical Accessibility",
      description:
        "Complex concepts are explained with examples or analogies; jargon is defined when first used",
      weight: weights.audience_comprehension,
      maxPoints: 10,
    },

    // ==================================================================
    // BRAND VOICE - identity and tone
    // ==================================================================
    {
      id: "brand_1",
      category: "brand_voice",
      criterion: "Voice Match",
      description:
        "Writing matches the brand's stated voice and identity. No off-brand tone, no hype, no exclamation marks unless explicitly part of the brand voice.",
      weight: weights.brand_voice,
      maxPoints: 10,
    },
    {
      id: "brand_2",
      category: "brand_voice",
      criterion: "Terminology Compliance",
      description: `Required terminology enforced: ${requiredList}. Relative dates converted to absolute dates.`,
      weight: weights.brand_voice,
      maxPoints: 10,
    },

    // ==================================================================
    // SEO & TECHNICAL - Baseline quality
    // ==================================================================
    {
      id: "seo_1",
      category: "seo_technical",
      criterion: "Keyword Integration",
      description:
        "Target keywords appear naturally throughout content at appropriate density (~2%) without stuffing",
      weight: weights.seo_technical,
      maxPoints: 10,
    },
  ];
  void sentenceWords; // sentence length is enforced in the writer/editor templates
}

// Legacy exports — kept for callers that don't have brand-config plumbing yet.
// Prefer getCategoryWeights(brand) and getRubric(brand) in new code.
export const CATEGORY_WEIGHTS = DEFAULT_CATEGORY_WEIGHTS;
export const PREDEFINED_RUBRIC = buildRubric(null);

/**
 * Returns the rubric. With no brand provided, returns the cached
 * PREDEFINED_RUBRIC (reference-stable across calls). With a brand, builds a
 * fresh rubric whose item descriptions reference the brand's audience,
 * banned words, and required terminology.
 */
export function getRubric(brand?: BrandConfig | null): RubricItem[] {
  if (!brand) return PREDEFINED_RUBRIC;
  return buildRubric(brand);
}
