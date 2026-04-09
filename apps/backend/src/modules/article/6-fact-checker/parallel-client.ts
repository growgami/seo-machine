import type { SearchSource } from "./model";
import { env } from "../../../env";

/**
 * Search for sources to verify a claim using Exa Search API.
 * Returns up to 10 results with excerpts for fact verification.
 */
export async function searchWithParallel(
  claim: string,
  searchQuery: string,
): Promise<SearchSource[]> {
  try {
    const response = await fetch("https://api.exa.ai/search", {
      method: "POST",
      headers: {
        "x-api-key": env.EXA_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `${searchQuery} ${claim}`,
        type: "auto",
        numResults: 10,
        contents: {
          text: { maxCharacters: 2000 },
          highlights: true,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`Exa search error (${response.status}): ${error}`);
      return [];
    }

    const data = (await response.json()) as {
      results?: Array<{
        title: string;
        url: string;
        text?: string;
        highlights?: string[];
        publishedDate?: string;
      }>;
    };

    const results = data.results ?? [];
    return results.map((result) => ({
      title: result.title ?? "",
      url: result.url,
      snippet:
        result.highlights?.join("\n") ?? result.text?.slice(0, 2000) ?? "",
      publishedDate: result.publishedDate ?? undefined,
    }));
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      console.error("[Exa] Request timed out after 15s");
    } else {
      console.error(
        `[Exa] Request failed: ${error instanceof Error ? error.message : error}`,
      );
    }
    return [];
  }
}
