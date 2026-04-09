import { analyzeKeywords } from "./analyzer";
import type { KeywordResearchResult } from "./model";
import { AhrefsKeywordProvider } from "./providers/ahrefs";
import type { KeywordProvider, KeywordProviderResult } from "./providers/base";
import { ExaKeywordProvider } from "./providers/exa";
import { GeminiSynthKeywordProvider } from "./providers/gemini-synth";
import { MozKeywordProvider } from "./providers/moz";
import { SemrushKeywordProvider } from "./providers/semrush";

const ALL_PROVIDERS: KeywordProvider[] = [
  ExaKeywordProvider,
  AhrefsKeywordProvider,
  SemrushKeywordProvider,
  MozKeywordProvider,
  GeminiSynthKeywordProvider, // always-available fallback
];

function mergeProviderResults(
  results: KeywordProviderResult[],
): KeywordProviderResult {
  const seen = new Set<string>();
  const serpResults = results
    .flatMap((r) => r.serpResults)
    .filter((s) => {
      if (seen.has(s.url)) return false;
      seen.add(s.url);
      return true;
    });

  const relatedQueries = Array.from(
    new Set(results.flatMap((r) => r.relatedQueries)),
  );

  return { serpResults, relatedQueries };
}

export const KeywordResearchService = {
  async run(topic: string): Promise<KeywordResearchResult> {
    const available = ALL_PROVIDERS.filter((p) => p.isAvailable());

    if (available.length === 0) {
      throw new Error("No keyword providers available");
    }

    const settled = await Promise.allSettled(
      available.map((p) => p.search(topic)),
    );
    const providerResults = settled
      .filter(
        (
          r,
        ): r is PromiseFulfilledResult<
          Awaited<ReturnType<(typeof available)[0]["search"]>>
        > => r.status === "fulfilled",
      )
      .map((r) => r.value);

    for (const r of settled) {
      if (r.status === "rejected") {
        console.warn(
          "[KeywordResearch] Provider failed:",
          r.reason instanceof Error ? r.reason.message : r.reason,
        );
      }
    }

    if (providerResults.length === 0) {
      throw new Error("All keyword research providers failed");
    }

    const merged = mergeProviderResults(providerResults);

    const { clusters, targets, contentGaps } = await analyzeKeywords(
      topic,
      merged.serpResults,
      merged.relatedQueries,
    );

    // Sort clusters by opportunity descending
    clusters.sort((a, b) => b.opportunity - a.opportunity);

    return {
      topic,
      clusters,
      targets,
      serpResults: merged.serpResults,
      contentGaps,
      timestamp: new Date().toISOString(),
    };
  },
};
