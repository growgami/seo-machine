import {
  type BrandConfig,
  DEFAULT_BRAND_CONFIG,
  safeParseBrandConfig,
} from "@seo-machine/brand-config";

import { getDb } from "./index";

let cached: BrandConfig | null = null;
let cacheLoadedAt = 0;

interface BrandConfigRow {
  id: string;
  brand_name: string;
  brand_url: string;
  brand_description: string;
  brand_voice: string;
  target_audience: string;
  editorial_guidelines: string;
  mental_model: BrandConfig["mentalModel"];
  banned_words: string[];
  required_terminology: BrandConfig["requiredTerminology"];
  schema_org_org: BrandConfig["schemaOrgOrg"];
  publisher_path_template: string;
  default_author: string;
  default_topics: string[];
  intro_formula: BrandConfig["introFormula"];
  rubric_weights: BrandConfig["rubricWeights"];
  updated_at: Date | string;
  updated_by: string;
}

/** Bun SQL may return JSONB columns as strings — parse if needed. */
function parseJsonb<T>(value: T | string): T {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }
  return value;
}

function rowToBrandConfig(row: BrandConfigRow): BrandConfig {
  return {
    id: row.id,
    brandName: row.brand_name,
    brandUrl: row.brand_url,
    brandDescription: row.brand_description,
    brandVoice: row.brand_voice,
    targetAudience: row.target_audience,
    editorialGuidelines: row.editorial_guidelines,
    mentalModel: parseJsonb(row.mental_model),
    bannedWords: parseJsonb(row.banned_words),
    requiredTerminology: parseJsonb(row.required_terminology),
    schemaOrgOrg: parseJsonb(row.schema_org_org),
    publisherPathTemplate: row.publisher_path_template,
    defaultAuthor: row.default_author,
    defaultTopics: parseJsonb(row.default_topics),
    introFormula: parseJsonb(row.intro_formula),
    rubricWeights: parseJsonb(row.rubric_weights),
    updatedAt: new Date(row.updated_at),
    updatedBy: row.updated_by,
  };
}

/**
 * Read the single brand_config row from Postgres, validate it with Zod,
 * and return a parsed BrandConfig. On any failure (missing DB, missing row,
 * malformed row), logs a warning and falls back to DEFAULT_BRAND_CONFIG so
 * the pipeline can still run.
 */
export async function loadBrandConfig(): Promise<BrandConfig> {
  try {
    const sql = getDb();
    const rows =
      await sql`SELECT * FROM brand_config WHERE id = 'default' LIMIT 1`;

    if (!rows || rows.length === 0) {
      console.warn(
        "[brand-config] No row found for id='default'. Using defaults.",
      );
      return DEFAULT_BRAND_CONFIG;
    }

    const candidate = rowToBrandConfig(rows[0] as BrandConfigRow);
    const parsed = safeParseBrandConfig(candidate);
    if (!parsed.success) {
      console.warn(
        "[brand-config] Row failed Zod validation. Using defaults.",
        parsed.error.flatten(),
      );
      return DEFAULT_BRAND_CONFIG;
    }
    return parsed.data;
  } catch (err) {
    console.warn(
      "[brand-config] Failed to load from Postgres. Using defaults.",
      err instanceof Error ? err.message : err,
    );
    return DEFAULT_BRAND_CONFIG;
  }
}

/**
 * Returns the cached brand config, loading from Postgres on first call.
 * Hot path — call this from prompt rendering, schema.org generation, etc.
 */
export async function getBrandConfig(): Promise<BrandConfig> {
  if (cached) return cached;
  cached = await loadBrandConfig();
  cacheLoadedAt = Date.now();
  return cached;
}

/**
 * Clear the in-memory cache. Called by POST /brand-config/invalidate after
 * the web admin UI saves an update.
 */
export function invalidateBrandConfig(): void {
  cached = null;
  cacheLoadedAt = 0;
}

export function getBrandConfigCacheAge(): number {
  return cacheLoadedAt === 0 ? -1 : Date.now() - cacheLoadedAt;
}
