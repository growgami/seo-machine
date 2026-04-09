"use server";

import type { Article, NewArticle } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { article } from "@/db/schema";
import { tryCatch } from "@/lib/actions/utils";
import { newId } from "@/lib/utils/cuid";

const createArticleSchema = z.object({
  title: z.string().min(1).max(200),
  slug: z.string().min(1).max(200),
  content: z.any(), // Lexical JSON content
});

const updateArticleSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  slug: z.string().min(1).max(200),
  content: z.any(), // Lexical JSON content
});

// Get all articles for the current user
export async function getUserArticles(userId: string): Promise<Article[]> {
  return tryCatch(
    "getUserArticles",
    async () => {
      const articles = await db.query.article.findMany({
        where: eq(article.userId, userId),
        orderBy: [desc(article.createdAt)],
      });
      return articles;
    },
    { userId },
  );
}

// Get a single article by ID (user must be owner)
export async function getArticle(id: string, userId: string): Promise<Article> {
  return tryCatch(
    "getArticle",
    async () => {
      const articleRecord = await db.query.article.findFirst({
        where: and(eq(article.id, id), eq(article.userId, userId)),
      });

      if (!articleRecord) {
        throw new Error("Article not found");
      }

      return articleRecord;
    },
    { userId },
  );
}

// Create a new article
export async function createArticle(
  data: {
    title: string;
    slug: string;
    content: object;
  },
  userId: string,
): Promise<Article> {
  return tryCatch(
    "createArticle",
    async () => {
      const validatedData = createArticleSchema.parse(data);

      // Check if slug is unique globally
      let finalSlug = validatedData.slug;
      let slugCounter = 1;

      while (true) {
        const existingArticle = await db.query.article.findFirst({
          where: eq(article.slug, finalSlug),
        });

        if (!existingArticle) {
          break;
        }

        // If slug exists, append a counter
        finalSlug = `${validatedData.slug}-${slugCounter}`;
        slugCounter++;

        // Prevent infinite loop
        if (slugCounter > 100) {
          throw new Error("Unable to generate unique slug");
        }
      }

      const newArticleData: NewArticle = {
        id: newId(),
        title: validatedData.title,
        slug: finalSlug,
        content: validatedData.content,
        userId,
      };

      const [newArticle] = await db
        .insert(article)
        .values(newArticleData)
        .returning();

      // Revalidate the articles list page
      revalidatePath("/article-review");

      return newArticle;
    },
    { userId },
  );
}

// Update an existing article
export async function updateArticle(
  data: {
    id: string;
    title: string;
    slug: string;
    content: object;
  },
  userId: string,
): Promise<Article> {
  return tryCatch(
    "updateArticle",
    async () => {
      const validatedData = updateArticleSchema.parse(data);

      // Check if article exists and belongs to user
      const existingArticle = await db.query.article.findFirst({
        where: and(
          eq(article.id, validatedData.id),
          eq(article.userId, userId),
        ),
      });

      if (!existingArticle) {
        throw new Error("Article not found");
      }

      // Check if new slug conflicts with other articles (excluding current one)
      let finalSlug = validatedData.slug;

      if (finalSlug !== existingArticle.slug) {
        let slugCounter = 1;

        while (true) {
          const slugConflict = await db.query.article.findFirst({
            where: and(eq(article.slug, finalSlug), eq(article.userId, userId)),
          });

          if (!slugConflict || slugConflict.id === existingArticle.id) {
            break;
          }

          // If slug exists, append a counter
          finalSlug = `${validatedData.slug}-${slugCounter}`;
          slugCounter++;

          // Prevent infinite loop
          if (slugCounter > 100) {
            throw new Error("Unable to generate unique slug");
          }
        }
      }

      const [updatedArticle] = await db
        .update(article)
        .set({
          title: validatedData.title,
          slug: finalSlug,
          content: validatedData.content,
          updatedAt: new Date(),
        })
        .where(
          and(eq(article.id, validatedData.id), eq(article.userId, userId)),
        )
        .returning();

      // Revalidate both the list and the specific article page
      revalidatePath("/article-review");
      revalidatePath(
        `/article-review/${updatedArticle.id}-${updatedArticle.slug}`,
      );

      return updatedArticle;
    },
    { userId },
  );
}

// Delete an article
export async function deleteArticle(id: string, userId: string): Promise<void> {
  return tryCatch(
    "deleteArticle",
    async () => {
      // Check if article exists and belongs to user
      const existingArticle = await db.query.article.findFirst({
        where: and(eq(article.id, id), eq(article.userId, userId)),
      });

      if (!existingArticle) {
        throw new Error("Article not found");
      }

      await db
        .delete(article)
        .where(and(eq(article.id, id), eq(article.userId, userId)));

      // Revalidate the articles list page
      revalidatePath("/article-review");
    },
    { userId },
  );
}
