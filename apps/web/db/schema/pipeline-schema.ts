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

export const pipeline = pgTable(
  "pipeline",
  {
    id: text("id").primaryKey(),
    status: text("status", {
      enum: ["pending", "running", "paused", "complete", "error", "cancelled"],
    })
      .default("pending")
      .notNull(),
    config: jsonb("config"),
    currentStep: integer("current_step").default(0).notNull(),
    workflowIds: jsonb("workflow_ids").$type<string[]>().default([]),
    results: jsonb("results"),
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
    index("pipeline_user_id_idx").on(table.userId),
    index("pipeline_status_idx").on(table.status),
  ],
);

export const pipelineRelations = relations(pipeline, ({ one }) => ({
  user: one(user, {
    fields: [pipeline.userId],
    references: [user.id],
  }),
}));

export type Pipeline = typeof pipeline.$inferSelect;
export type NewPipeline = typeof pipeline.$inferInsert;
