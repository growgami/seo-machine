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

// Metadata structure for image generation tasks
export interface ImageGenerationMetadata {
  title: string;
  description: string;
  variationCount: number;
  imagesPerDescription: number;
}

// Generated description from Step 1
export interface GeneratedDescription {
  index: number;
  description: string;
}

// Generated image from Step 2
export interface GeneratedImage {
  descriptionIndex: number;
  imageIndex: number;
  url: string;
  publicId: string;
}

// Data structure for storing results
export interface ImageGenerationData {
  descriptions?: GeneratedDescription[];
  images?: GeneratedImage[];
}

export const imageGeneration = pgTable(
  "image_generation",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    metadata: jsonb("metadata").$type<ImageGenerationMetadata>(),
    data: jsonb("data").$type<ImageGenerationData>(),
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
    index("image_generation_user_id_idx").on(table.userId),
    index("image_generation_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("image_generation_status_idx").on(table.status),
  ],
);

export const imageGenerationRelations = relations(
  imageGeneration,
  ({ one }) => ({
    user: one(user, {
      fields: [imageGeneration.userId],
      references: [user.id],
    }),
  }),
);

export type ImageGeneration = typeof imageGeneration.$inferSelect;
export type NewImageGeneration = typeof imageGeneration.$inferInsert;
