import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

// Metadata structure for article generation tasks
export interface ArticleGenerationMetadata {
  topic?: string;
  keywords: string;
  description?: string;
  tags?: string;
  wordcount: {
    min: number; // default: 1500
    max: number; // default: 2000
  };
  articleStructure?: string;
  publishTarget?: "contentful" | "google-docs" | "both" | "none";
  selectedKeywordTarget?: {
    keyword: string;
    clusterId?: string;
    opportunity?: number;
    rationale?: string;
    suggestedTitle?: string;
  };
  stylePreset?: string;
}

export const articleGeneration = pgTable(
  "article_generation",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    metadata: jsonb("metadata").$type<ArticleGenerationMetadata>(),
    data: jsonb("data"),
    status: text("status", {
      enum: ["not-started", "pending", "running", "complete", "error"],
    })
      .default("not-started")
      .notNull(),
    archived: boolean("archived").default(false).notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("article_generation_user_id_idx").on(table.userId),
    index("article_generation_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("article_generation_status_idx").on(table.status),
  ],
);

export const articleGenerationRelations = relations(
  articleGeneration,
  ({ one }) => ({
    user: one(user, {
      fields: [articleGeneration.userId],
      references: [user.id],
    }),
  }),
);

export type ArticleGeneration = typeof articleGeneration.$inferSelect;
export type NewArticleGeneration = typeof articleGeneration.$inferInsert;
