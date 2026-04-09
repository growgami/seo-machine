import { relations } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

export const article = pgTable(
  "article",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    content: jsonb("content").notNull(), // Lexical editor JSON state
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
    index("article_user_id_idx").on(table.userId),
    index("article_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const articleRelations = relations(article, ({ one }) => ({
  user: one(user, {
    fields: [article.userId],
    references: [user.id],
  }),
}));

export const userRelations = relations(user, ({ many }) => ({
  articles: many(article),
}));

export type Article = typeof article.$inferSelect;
export type NewArticle = typeof article.$inferInsert;
