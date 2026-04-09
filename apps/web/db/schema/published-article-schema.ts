import { relations } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

export const publishedArticle = pgTable(
  "published_article",
  {
    id: text("id").primaryKey(),
    workflowId: text("workflow_id").notNull(),
    pipelineId: text("pipeline_id"),
    contentfulEntryId: text("contentful_entry_id"),
    contentfulEditorUrl: text("contentful_editor_url"),
    contentfulStatus: text("contentful_status", {
      enum: ["draft", "published", "error"],
    }).default("draft"),
    googleDocsId: text("google_docs_id"),
    googleDocsUrl: text("google_docs_url"),
    heroAssetId: text("hero_asset_id"),
    inlineAssetIds: jsonb("inline_asset_ids").$type<string[]>(),
    assetManifest: jsonb("asset_manifest").$type<Record<string, unknown>>(),
    utmLink: text("utm_link"),
    sourceKeyword: text("source_keyword"),
    finalReviewApprovedAt: timestamp("final_review_approved_at"),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("published_article_user_id_idx").on(table.userId),
    index("published_article_workflow_id_idx").on(table.workflowId),
    index("published_article_slug_idx").on(table.slug),
  ],
);

export const publishedArticleRelations = relations(
  publishedArticle,
  ({ one }) => ({
    user: one(user, {
      fields: [publishedArticle.userId],
      references: [user.id],
    }),
  }),
);

export type PublishedArticle = typeof publishedArticle.$inferSelect;
export type NewPublishedArticle = typeof publishedArticle.$inferInsert;
