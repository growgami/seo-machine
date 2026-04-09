import { logger } from "@/lib/logger";

function toActionErrorMessage(functionName: string, error: unknown): string {
  if (error instanceof Error) {
    const message = error.message.trim();
    if (!message) {
      return `Failed to execute ${functionName}`;
    }

    if (message.startsWith("Failed query:")) {
      return `Unable to complete ${functionName}. Please try again.`;
    }

    return message;
  }

  return `Failed to execute ${functionName}`;
}

/**
 * Generic tryCatch wrapper for server actions
 * Logs the function name and execution time, handles errors gracefully
 *
 * @param functionName - Name of the function being executed (for logging)
 * @param fn - The async function to wrap
 * @returns Promise with the result of the function or throws an error
 *
 * @example
 * ```ts
 * export async function getUserArticles(userId: string): Promise<Article[]> {
 *   return tryCatch("getUserArticles", async () => {
 *     const articles = await db.query.article.findMany({
 *       where: eq(article.userId, userId),
 *       orderBy: [desc(article.createdAt)],
 *     });
 *     return articles;
 *   });
 * }
 * ```
 */
export async function tryCatch<T>(
  functionName: string,
  fn: () => Promise<T>,
  args?: { userId?: string },
): Promise<T> {
  const startTime = Date.now();

  try {
    const result = await fn();
    const duration = Date.now() - startTime;
    logger.info(`SERVER ACTION: ${functionName} (${duration}ms)`, args);
    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(`SERVER ACTION: ${functionName} (${duration}ms)`, {
      error,
      ...args,
    });
    throw new Error(toActionErrorMessage(functionName, error), {
      cause: error,
    });
  }
}
