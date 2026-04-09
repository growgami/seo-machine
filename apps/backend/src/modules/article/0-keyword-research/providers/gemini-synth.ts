import { z } from "zod";

import { generateObject } from "../../../../ai/generateObject";
import type { SERPResult } from "../model";
import type { KeywordProvider, KeywordProviderResult } from "./base";

const serpResultSchema = z.object({
  results: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      snippet: z.string(),
      domain: z.string(),
    }),
  ),
  relatedQueries: z.array(z.string()),
});

export const GeminiSynthKeywordProvider: KeywordProvider = {
  name: "gemini-synth",

  isAvailable() {
    return true; // always available — uses Gemini which is always configured
  },

  async search(topic: string, limit = 20): Promise<KeywordProviderResult> {
    const { object } = await generateObject({
      schema: serpResultSchema,
      modelKey: "GEMINI_3_FLASH",
      prompt: `You are simulating SERP (search engine results page) data for keyword research.

Generate ${limit} realistic search results for the topic: "${topic}"

Requirements:
- Results should look like real web pages from authoritative domains (investopedia.com, coindesk.com, cointelegraph.com, nerdwallet.com, bankrate.com, forbes.com, bloomberg.com, reuters.com, etc.)
- Titles should be realistic article headlines
- Snippets should be 1-2 sentence summaries of what the article covers
- Include a mix of educational, news, and comparison content
- Also generate 10-15 related search queries that users commonly search alongside this topic

Return structured data matching the schema exactly.`,
    });

    const serpResults: SERPResult[] = object.results.map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.snippet,
      domain: r.domain,
    }));

    return {
      serpResults,
      relatedQueries: object.relatedQueries,
    };
  },
};
