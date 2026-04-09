import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import type {
  IntroFormula,
  MentalModel,
  RequiredTerm,
  RubricWeights,
  SchemaOrgOrganization,
} from "@seo-machine/brand-config";

/**
 * Single-row brand configuration. The id is always "default" for the
 * single-tenant case. To support multi-tenant later, swap the primary key
 * for a workspace_id and add an index.
 *
 * The shape of every JSONB column matches the BrandConfig type in
 * @seo-machine/brand-config — keep them in sync.
 */
export const brandConfig = pgTable("brand_config", {
  id: text("id").primaryKey().default("default"),
  brandName: text("brand_name").notNull(),
  brandUrl: text("brand_url").notNull(),
  brandDescription: text("brand_description").notNull(),
  brandVoice: text("brand_voice").notNull(),
  targetAudience: text("target_audience").notNull(),
  editorialGuidelines: text("editorial_guidelines").notNull(),
  mentalModel: jsonb("mental_model").$type<MentalModel>().notNull(),
  bannedWords: jsonb("banned_words").$type<string[]>().notNull(),
  requiredTerminology: jsonb("required_terminology")
    .$type<RequiredTerm[]>()
    .notNull(),
  schemaOrgOrg: jsonb("schema_org_org")
    .$type<SchemaOrgOrganization>()
    .notNull(),
  publisherPathTemplate: text("publisher_path_template").notNull(),
  defaultAuthor: text("default_author").notNull(),
  defaultTopics: jsonb("default_topics").$type<string[]>().notNull(),
  introFormula: jsonb("intro_formula").$type<IntroFormula>().notNull(),
  rubricWeights: jsonb("rubric_weights").$type<RubricWeights>().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedBy: text("updated_by").notNull().default("system"),
});

export type BrandConfigRow = typeof brandConfig.$inferSelect;
export type NewBrandConfigRow = typeof brandConfig.$inferInsert;
