"use server";

import type { FactCheckResults } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { factCheckRun } from "@/db/schema";
import { tryCatch } from "@/lib/actions/utils";
import { newId } from "@/lib/utils/cuid";

// Get all runs for a user, excluding large columns for list performance
export async function getUserFactCheckRuns(userId: string) {
  return tryCatch(
    "getUserFactCheckRuns",
    async () => {
      const runs = await db.query.factCheckRun.findMany({
        where: eq(factCheckRun.userId, userId),
        orderBy: [desc(factCheckRun.createdAt)],
        columns: {
          id: true,
          title: true,
          status: true,
          totalFacts: true,
          verifiedFacts: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return runs;
    },
    { userId },
  );
}

// Create a new fact check run with status "pending"
export async function createFactCheckRun(
  data: { title: string; articleContent: string },
  userId: string,
) {
  return tryCatch(
    "createFactCheckRun",
    async () => {
      const [run] = await db
        .insert(factCheckRun)
        .values({
          id: newId(),
          title: data.title,
          articleContent: data.articleContent,
          userId,
          status: "pending",
        })
        .returning();

      revalidatePath("/fact-checker");

      return run;
    },
    { userId },
  );
}

// Get a single run with ALL columns (including results and articleContent)
export async function getFactCheckRun(id: string, userId: string) {
  return tryCatch(
    "getFactCheckRun",
    async () => {
      const run = await db.query.factCheckRun.findFirst({
        where: and(eq(factCheckRun.id, id), eq(factCheckRun.userId, userId)),
      });

      if (!run) {
        throw new Error("Fact check run not found");
      }

      return run;
    },
    { userId },
  );
}

// Update status and optional progress fields
export async function updateFactCheckRunStatus(
  id: string,
  userId: string,
  status: "pending" | "extracting" | "verifying" | "complete" | "error",
  progress?: {
    totalFacts?: number;
    verifiedFacts?: number;
    errorMessage?: string;
  },
) {
  return tryCatch("updateFactCheckRunStatus", async () => {
    const [updated] = await db
      .update(factCheckRun)
      .set({
        status,
        ...(progress?.totalFacts !== undefined && {
          totalFacts: progress.totalFacts,
        }),
        ...(progress?.verifiedFacts !== undefined && {
          verifiedFacts: progress.verifiedFacts,
        }),
        ...(progress?.errorMessage !== undefined && {
          errorMessage: progress.errorMessage,
        }),
      })
      .where(and(eq(factCheckRun.id, id), eq(factCheckRun.userId, userId)))
      .returning();

    if (!updated) throw new Error("Not found or access denied");

    revalidatePath("/fact-checker");

    return updated;
  });
}

// Store final results and set status to "complete"
export async function updateFactCheckRunResults(
  id: string,
  userId: string,
  results: FactCheckResults,
) {
  return tryCatch("updateFactCheckRunResults", async () => {
    const [updated] = await db
      .update(factCheckRun)
      .set({
        results,
        status: "complete",
      })
      .where(and(eq(factCheckRun.id, id), eq(factCheckRun.userId, userId)))
      .returning();

    if (!updated) throw new Error("Not found or access denied");

    revalidatePath("/fact-checker");
    revalidatePath(`/fact-checker/${id}`);

    return updated;
  });
}

// Delete a run (checks userId ownership first)
export async function deleteFactCheckRun(id: string, userId: string) {
  return tryCatch(
    "deleteFactCheckRun",
    async () => {
      const run = await db.query.factCheckRun.findFirst({
        where: and(eq(factCheckRun.id, id), eq(factCheckRun.userId, userId)),
        columns: { id: true },
      });

      if (!run) {
        throw new Error("Fact check run not found");
      }

      await db.delete(factCheckRun).where(eq(factCheckRun.id, id));

      revalidatePath("/fact-checker");
    },
    { userId },
  );
}
