/**
 * BrandConfig — the single source of truth for everything brand-specific in
 * the SEO Machine pipeline. Stored as a single row in Postgres (`brand_config`
 * table, id='default') and read by both the web admin UI and the backend
 * pipeline at workflow time.
 *
 * Editing this type? Also update:
 *  - packages/brand-config/src/schema.ts (zod validator)
 *  - packages/brand-config/src/defaults.ts (default seed values)
 *  - apps/web/db/schema/brand-config-schema.ts (drizzle column definitions)
 *  - the BrandConfigForm in apps/web/app/(admin)/admin/brand/_components/
 */

export interface RequiredTerm {
  /** The canonical term that should appear in copy. e.g. "ecosystem" */
  term: string;
  /** Short note explaining the rule. e.g. "one word, lowercase" */
  note?: string;
}

export interface SchemaOrgOrganization {
  /** Display name of the publishing organization */
  name: string;
  /** Canonical URL of the organization */
  url: string;
  /** Absolute URL to a square logo (used in JSON-LD) */
  logo: string;
  /** Optional social profile URLs (Twitter, LinkedIn, etc.) */
  sameAs?: string[];
}

export interface IntroFormula {
  /** Max characters for paragraph 1 (the data anchor / hook) */
  p1MaxChars: number;
  /** Max characters for paragraph 2 (the bolded answer) */
  p2MaxChars: number;
  /** Max characters for paragraph 3 (the roadmap / what you will learn) */
  p3MaxChars: number;
  /** How many key takeaways to include after the intro */
  takeawayCount: number;
  /** Max characters per key takeaway bullet */
  takeawayMaxChars: number;
  /** Hard ceiling for any body sentence (in words) */
  sentenceMaxWords: number;
  /** Hard ceiling for any body paragraph (in characters) */
  paragraphMaxChars: number;
}

export interface RubricWeights {
  brief_fidelity: number;
  editorial_compliance: number;
  audience_comprehension: number;
  brand_voice: number;
  seo_technical: number;
}

export interface MentalModel {
  /** Identity statement. e.g. "Acme is infrastructure, not a startup." */
  identity: string;
  /** Voice description. e.g. "No hype. No exclamation marks." */
  voice: string;
  /** Audience description. e.g. "Regulators, Fintech CTOs, Institutional Investors." */
  audience: string;
}

export interface BrandConfig {
  /** Unique row id. Always "default" for the single-tenant case. */
  id: string;
  /** Display name of the brand. Used in prompts, schema.org, UI header. */
  brandName: string;
  /** Canonical URL of the brand site. e.g. "https://example.com" */
  brandUrl: string;
  /** One-paragraph elevator pitch. Used in research and writing-plan prompts. */
  brandDescription: string;
  /** Long-form voice description. Used by writer + editor templates. */
  brandVoice: string;
  /** Description of who reads this content. Used in writer/editor/assessment. */
  targetAudience: string;
  /** Markdown editorial guidelines, injected as global context per workflow. */
  editorialGuidelines: string;
  /** Editor mental model (identity / voice / audience triad). */
  mentalModel: MentalModel;
  /** Words that must never appear in published copy. */
  bannedWords: string[];
  /** Required spelling / terminology rules. */
  requiredTerminology: RequiredTerm[];
  /** schema.org Organization JSON-LD source. */
  schemaOrgOrg: SchemaOrgOrganization;
  /** URL path template for published articles. e.g. "/blog/{slug}". */
  publisherPathTemplate: string;
  /** Default author byline. */
  defaultAuthor: string;
  /** Default tags applied to articles when none are provided. */
  defaultTopics: string[];
  /** Editorial intro physics. */
  introFormula: IntroFormula;
  /** Per-category rubric weights for assessment scoring. */
  rubricWeights: RubricWeights;
  /** Audit timestamp of last update. */
  updatedAt: Date;
  /** Audit identifier of who last updated. */
  updatedBy: string;
}
