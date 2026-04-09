import { relations } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

export const keywordResearch = pgTable(
  "keyword_research",
  {
    id: text("id").primaryKey(),
    topic: text("topic").notNull(),
    results: jsonb("results"),
    selectedTarget: jsonb("selected_target"),
    workflowId: text("workflow_id"),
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
    index("keyword_research_user_id_idx").on(table.userId),
    index("keyword_research_workflow_id_idx").on(table.workflowId),
  ],
);

export const keywordResearchRelations = relations(
  keywordResearch,
  ({ one }) => ({
    user: one(user, {
      fields: [keywordResearch.userId],
      references: [user.id],
    }),
  }),
);

export type KeywordResearch = typeof keywordResearch.$inferSelect;
export type NewKeywordResearch = typeof keywordResearch.$inferInsert;
