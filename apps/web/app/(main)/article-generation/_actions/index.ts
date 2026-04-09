"use server";

import type {
  ArticleGeneration,
  ArticleGenerationMetadata,
  NewArticleGeneration,
} from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { articleGeneration } from "@/db/schema";
import { tryCatch } from "@/lib/actions/utils";
import { newId } from "@/lib/utils/cuid";

// Validation schemas
const wordcountSchema = z.object({
  min: z.number().min(100).max(10000).default(1500),
  max: z.number().min(100).max(10000).default(2000),
});

const metadataSchema = z.object({
  keywords: z.string(),
  description: z.string().optional(),
  tags: z.string().optional(),
  wordcount: wordcountSchema,
  articleStructure: z.string().optional(),
});

const createArticleWorkflowSchema = z.object({
  title: z.string().min(1).max(200),
  metadata: metadataSchema.optional(),
});

const updateArticleWorkflowSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  metadata: metadataSchema.optional(),
});

// Get all non-archived generation tasks for the current user
export async function getUserArticleWorkflows(
  userId: string,
): Promise<ArticleGeneration[]> {
  return tryCatch(
    "getUserArticleWorkflows",
    async () => {
      const tasks = await db.query.articleGeneration.findMany({
        where: and(
          eq(articleGeneration.userId, userId),
          eq(articleGeneration.archived, false),
        ),
        orderBy: [desc(articleGeneration.createdAt)],
      });
      return tasks;
    },
    { userId },
  );
}

// Get a single generation task by ID (user must be owner)
export async function getArticleWorkflow(
  id: string,
  userId: string,
): Promise<ArticleGeneration> {
  return tryCatch(
    "getArticleWorkflow",
    async () => {
      const task = await db.query.articleGeneration.findFirst({
        where: and(eq(articleGeneration.id, id)),
      });

      if (!task) {
        throw new Error("Article Workflow not found");
      }

      if (task.userId !== userId) {
        throw new Error("You do not have access to this Article Workflow");
      }
      return task;
    },
    { userId },
  );
}

// Create a new generation task
export async function createArticleWorkflow(
  data: {
    title: string;
    metadata?: ArticleGenerationMetadata;
  },
  userId: string,
): Promise<ArticleGeneration> {
  return tryCatch(
    "createArticleWorkflow",
    async () => {
      const validatedData = createArticleWorkflowSchema.parse(data);

      const defaultMetadata: ArticleGenerationMetadata = {
        keywords: "",
        wordcount: { min: 1500, max: 2000 },
      };

      const newTask: NewArticleGeneration = {
        id: newId(),
        title: validatedData.title,
        metadata: validatedData.metadata ?? defaultMetadata,
        userId,
        status: "not-started",
      };

      const [createdTask] = await db
        .insert(articleGeneration)
        .values(newTask)
        .returning();

      revalidatePath("/article-generation");

      return createdTask;
    },
    { userId },
  );
}

// Update an existing generation task (title and metadata only)
export async function updateArticleWorkflow(
  data: {
    id: string;
    title: string;
    metadata?: ArticleGenerationMetadata;
  },
  userId: string,
): Promise<ArticleGeneration> {
  return tryCatch(
    "updateArticleWorkflow",
    async () => {
      const validatedData = updateArticleWorkflowSchema.parse(data);

      // Check if task exists and belongs to user
      const existingTask = await db.query.articleGeneration.findFirst({
        where: and(
          eq(articleGeneration.id, validatedData.id),
          eq(articleGeneration.userId, userId),
        ),
      });

      if (!existingTask) {
        throw new Error("Generation task not found");
      }

      const [updatedTask] = await db
        .update(articleGeneration)
        .set({
          title: validatedData.title,
          metadata: validatedData.metadata,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(articleGeneration.id, validatedData.id),
            eq(articleGeneration.userId, userId),
          ),
        )
        .returning();

      // Create/update context files in Redis for this workflow
      // This creates Editorial Guidelines (global) and Article Data (Step 1)
      if (validatedData.metadata) {
        const { api } = await import("@/lib/eden/client");
        await api.article.metadata({ workflowId: validatedData.id }).post({
          title: validatedData.title,
          keywords: validatedData.metadata.keywords,
          description: validatedData.metadata.description,
          tags: validatedData.metadata.tags,
          articleStructure: validatedData.metadata.articleStructure,
          wordCount: validatedData.metadata.wordcount,
        });
      }

      revalidatePath("/article-generation");
      revalidatePath(`/article-generation/${updatedTask.id}`);

      return updatedTask;
    },
    { userId },
  );
}

// Archive an article workflow (soft delete)
export async function archiveArticleWorkflow(
  id: string,
  userId: string,
): Promise<void> {
  return tryCatch(
    "archiveArticleWorkflow",
    async () => {
      // Check if task exists and belongs to user
      const existingTask = await db.query.articleGeneration.findFirst({
        where: and(
          eq(articleGeneration.id, id),
          eq(articleGeneration.userId, userId),
        ),
      });

      if (!existingTask) {
        throw new Error("Article workflow not found");
      }

      await db
        .update(articleGeneration)
        .set({
          archived: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(articleGeneration.id, id),
            eq(articleGeneration.userId, userId),
          ),
        );

      revalidatePath("/article-generation");
    },
    { userId },
  );
}
