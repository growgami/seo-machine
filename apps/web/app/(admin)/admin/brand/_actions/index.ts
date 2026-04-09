"use server";

import { cookies } from "next/headers";

import {
  type BrandConfig,
  type BrandConfigInput,
  brandConfigInputSchema,
  DEFAULT_BRAND_CONFIG,
} from "@seo-machine/brand-config";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { brandConfig } from "@/db/schema";
import { env } from "@/lib/env";
import {
  isValidSimpleAuthToken,
  SIMPLE_AUTH_COOKIE,
} from "@/lib/auth/simple-auth";

async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SIMPLE_AUTH_COOKIE)?.value;
  if (!token || !isValidSimpleAuthToken(token)) {
    throw new Error("Unauthorized");
  }
}

/**
 * Read the single brand_config row. Falls back to DEFAULT_BRAND_CONFIG when
 * the table is empty (e.g. first run before db:seed).
 */
export async function getBrandConfigAction(): Promise<BrandConfig> {
  await requireAdmin();
  const rows = await db
    .select()
    .from(brandConfig)
    .where(eq(brandConfig.id, "default"))
    .limit(1);

  if (rows.length === 0) {
    return DEFAULT_BRAND_CONFIG;
  }

  const row = rows[0];
  return {
    id: row.id,
    brandName: row.brandName,
    brandUrl: row.brandUrl,
    brandDescription: row.brandDescription,
    brandVoice: row.brandVoice,
    targetAudience: row.targetAudience,
    editorialGuidelines: row.editorialGuidelines,
    mentalModel: row.mentalModel,
    bannedWords: row.bannedWords,
    requiredTerminology: row.requiredTerminology,
    schemaOrgOrg: row.schemaOrgOrg,
    publisherPathTemplate: row.publisherPathTemplate,
    defaultAuthor: row.defaultAuthor,
    defaultTopics: row.defaultTopics,
    introFormula: row.introFormula,
    rubricWeights: row.rubricWeights,
    updatedAt: row.updatedAt,
    updatedBy: row.updatedBy,
  };
}

/**
 * Validate, persist, and notify the backend to invalidate its cache.
 */
export async function updateBrandConfigAction(
  input: BrandConfigInput,
): Promise<BrandConfig> {
  await requireAdmin();

  const parsed = brandConfigInputSchema.parse(input);

  const updatedBy = "admin"; // TODO wire actual user once we have auth user id

  const existing = await db
    .select()
    .from(brandConfig)
    .where(eq(brandConfig.id, "default"))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(brandConfig).values({
      id: "default",
      ...parsed,
      updatedBy,
    });
  } else {
    await db
      .update(brandConfig)
      .set({ ...parsed, updatedBy })
      .where(eq(brandConfig.id, "default"));
  }

  // Best-effort invalidate the backend cache. Don't fail the save if the
  // backend is unreachable — the next call from the backend will reload
  // anyway when its cache eventually expires (or on restart).
  try {
    const url = `${env.NEXT_PUBLIC_API_CLIENT_URL.replace(/\/$/, "")}/brand-config/invalidate`;
    await fetch(url, {
      method: "POST",
      headers: {
        "x-api-key": env.NEXT_PUBLIC_API_AUTH_KEY,
        "Content-Type": "application/json",
      },
    });
  } catch (err) {
    console.warn(
      "[brand-config] backend invalidate failed:",
      err instanceof Error ? err.message : err,
    );
  }

  return getBrandConfigAction();
}
