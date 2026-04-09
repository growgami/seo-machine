import { env } from "../../../../env";
import type { SERPResult } from "../model";
import type { KeywordProvider, KeywordProviderResult } from "./base";

interface ExaSearchResult {
  id: string;
  url: string;
  title: string;
  text?: string;
  highlights?: string[];
}

interface ExaSearchResponse {
  results: ExaSearchResult[];
}

export const ExaKeywordProvider: KeywordProvider = {
  name: "exa",

  isAvailable() {
    return Boolean(env.EXA_API_KEY);
  },

  async search(topic: string, limit = 20): Promise<KeywordProviderResult> {
    const response = await fetch("https://api.exa.ai/search", {
      method: "POST",
      headers: {
        "x-api-key": env.EXA_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: topic,
        type: "auto",
        numResults: limit,
        contents: {
          text: { maxCharacters: 500 },
          highlights: true,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Exa search error (${response.status}): ${error}`);
    }

    const data = (await response.json()) as ExaSearchResponse;

    const serpResults: SERPResult[] = data.results.map((r) => ({
      title: r.title ?? "",
      url: r.url,
      snippet: r.highlights?.[0] ?? r.text?.slice(0, 200) ?? "",
      domain: new URL(r.url).hostname.replace(/^www\./, ""),
    }));

    // Derive related queries from result titles by extracting unique noun phrases
    const relatedQueries = Array.from(
      new Set(
        data.results
          .map((r) => r.title)
          .filter(Boolean)
          .slice(0, 10),
      ),
    ) as string[];

    return { serpResults, relatedQueries };
  },
};
