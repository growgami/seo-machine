import { relations } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

// JSONB shape for fact check results, matching the backend FactCheckerPayload
export interface FactCheckResults {
  facts: Array<{
    fact: {
      id: string;
      statement: string;
      sourceSpan?: string;
      searchQuery: string;
      context: string;
      location: string;
    };
    status: "True" | "Mostly True" | "Misleading" | "False" | "Unverifiable";
    reasoning: string;
    sources: Array<{
      title: string;
      url: string;
      snippet: string;
      publishedDate?: string;
      quotes?: string[];
    }>;
    confidence: number;
    verifiedAt: number;
    recommendations?: Array<{
      replacement: string;
      sourceIndices: number[];
      confidence: number;
      approach: "correct" | "qualify" | "soften";
    }>;
  }>;
  summary: {
    totalFacts: number;
    trueCount: number;
    mostlyTrueCount: number;
    misleadingCount: number;
    falseCount: number;
    unverifiableCount: number;
    overallAccuracyScore: number;
  };
  generatedAt: number;
}

export const factCheckRun = pgTable(
  "fact_check_run",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    articleContent: text("article_content").notNull(),
    status: text("status", {
      enum: ["pending", "extracting", "verifying", "complete", "error"],
    })
      .default("pending")
      .notNull(),
    results: jsonb("results").$type<FactCheckResults>(),
    totalFacts: integer("total_facts"),
    verifiedFacts: integer("verified_facts"),
    errorMessage: text("error_message"),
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
    index("fact_check_run_user_id_idx").on(table.userId),
    index("fact_check_run_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("fact_check_run_status_idx").on(table.status),
  ],
);

export const factCheckRunRelations = relations(factCheckRun, ({ one }) => ({
  user: one(user, {
    fields: [factCheckRun.userId],
    references: [user.id],
  }),
}));

export type FactCheckRun = typeof factCheckRun.$inferSelect;
export type NewFactCheckRun = typeof factCheckRun.$inferInsert;
