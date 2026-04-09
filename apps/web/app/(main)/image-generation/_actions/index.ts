"use server";

import type {
  ImageGeneration,
  ImageGenerationMetadata,
  NewImageGeneration,
} from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { imageGeneration } from "@/db/schema";
import { tryCatch } from "@/lib/actions/utils";
import { newId } from "@/lib/utils/cuid";

// Validation schemas
const metadataSchema = z.object({
  title: z.string(),
  description: z.string(),
  variationCount: z.number().min(1).max(10).default(3),
  imagesPerDescription: z.number().min(1).max(5).default(2),
});

const createImageGenerationSchema = z.object({
  title: z.string().min(1).max(200),
  metadata: metadataSchema.optional(),
});

const updateImageGenerationSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  metadata: metadataSchema.optional(),
});

// Get all non-archived image generation tasks for the current user
export async function getUserImageGenerations(
  userId: string,
): Promise<ImageGeneration[]> {
  return tryCatch(
    "getUserImageGenerations",
    async () => {
      const tasks = await db.query.imageGeneration.findMany({
        where: and(
          eq(imageGeneration.userId, userId),
          eq(imageGeneration.archived, false),
        ),
        orderBy: [desc(imageGeneration.createdAt)],
      });
      return tasks;
    },
    { userId },
  );
}

// Get a single image generation task by ID (user must be owner)
export async function getImageGeneration(
  id: string,
  userId: string,
  isAdmin?: boolean,
): Promise<ImageGeneration> {
  return tryCatch(
    "getImageGeneration",
    async () => {
      const task = await db.query.imageGeneration.findFirst({
        where: isAdmin
          ? eq(imageGeneration.id, id)
          : and(eq(imageGeneration.id, id), eq(imageGeneration.userId, userId)),
      });

      if (!task) {
        throw new Error("Image generation task not found");
      }

      return task;
    },
    { userId },
  );
}

// Create a new image generation task
export async function createImageGeneration(
  data: {
    title: string;
    metadata?: ImageGenerationMetadata;
  },
  userId: string,
): Promise<ImageGeneration> {
  return tryCatch(
    "createImageGeneration",
    async () => {
      const validatedData = createImageGenerationSchema.parse(data);

      const defaultMetadata: ImageGenerationMetadata = {
        title: validatedData.title,
        description: "",
        variationCount: 3,
        imagesPerDescription: 2,
      };

      const newTask: NewImageGeneration = {
        id: newId(),
        title: validatedData.title,
        metadata: validatedData.metadata ?? defaultMetadata,
        userId,
        status: "not-started",
      };

      const [createdTask] = await db
        .insert(imageGeneration)
        .values(newTask)
        .returning();

      revalidatePath("/image-generation");

      return createdTask;
    },
    { userId },
  );
}

// Update an existing image generation task
export async function updateImageGeneration(
  data: {
    id: string;
    title: string;
    metadata?: ImageGenerationMetadata;
  },
  userId: string,
): Promise<ImageGeneration> {
  return tryCatch(
    "updateImageGeneration",
    async () => {
      const validatedData = updateImageGenerationSchema.parse(data);

      const existingTask = await db.query.imageGeneration.findFirst({
        where: and(
          eq(imageGeneration.id, validatedData.id),
          eq(imageGeneration.userId, userId),
        ),
      });

      if (!existingTask) {
        throw new Error("Image generation task not found");
      }

      const [updatedTask] = await db
        .update(imageGeneration)
        .set({
          title: validatedData.title,
          metadata: validatedData.metadata,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(imageGeneration.id, validatedData.id),
            eq(imageGeneration.userId, userId),
          ),
        )
        .returning();

      revalidatePath("/image-generation");
      revalidatePath(`/image-generation/${updatedTask.id}`);

      return updatedTask;
    },
    { userId },
  );
}

// Archive an image generation task (soft delete)
export async function archiveImageGeneration(
  id: string,
  userId: string,
): Promise<void> {
  return tryCatch(
    "archiveImageGeneration",
    async () => {
      const existingTask = await db.query.imageGeneration.findFirst({
        where: and(
          eq(imageGeneration.id, id),
          eq(imageGeneration.userId, userId),
        ),
      });

      if (!existingTask) {
        throw new Error("Image generation task not found");
      }

      await db
        .update(imageGeneration)
        .set({
          archived: true,
          updatedAt: new Date(),
        })
        .where(
          and(eq(imageGeneration.id, id), eq(imageGeneration.userId, userId)),
        );

      revalidatePath("/image-generation");
    },
    { userId },
  );
}
