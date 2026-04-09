import { z } from "zod";

import { generateObject } from "../../../ai/generateObject";
import type {
  ContentGap,
  KeywordCluster,
  KeywordTarget,
  SERPResult,
} from "./model";

const keywordClusterSchema = z.object({
  name: z.string(),
  primaryKeyword: z.string(),
  keywords: z.array(z.string()),
  avgDifficulty: z.enum(["easy", "medium", "hard"]),
  opportunity: z.number().min(0).max(100),
});

const keywordTargetSchema = z.object({
  keyword: z.string(),
  slug: z.string(),
  suggestedTitle: z.string(),
  searchVolume: z.enum(["high", "medium", "low"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  intent: z.enum(["informational", "transactional", "navigational"]),
  cluster: z.string(),
  relatedKeywords: z.array(z.string()),
  contentGaps: z.array(z.string()),
});

const contentGapSchema = z.object({
  topic: z.string(),
  reason: z.string(),
  existingCoverage: z.enum(["none", "partial", "outdated"]),
  opportunity: z.enum(["high", "medium", "low"]),
});

const analysisSchema = z.object({
  clusters: z.array(keywordClusterSchema),
  targets: z.array(keywordTargetSchema),
  contentGaps: z.array(contentGapSchema),
});

const SYSTEM_PROMPT = `You are an SEO strategist for a fintech/stablecoin neobank's learn center.
Your job is to analyze SERP results and identify keyword opportunities, content clusters, and gaps
in coverage for educational fintech content. Focus on topics relevant to stablecoins, digital payments,
personal finance, crypto, and neobanking. Prioritize informational content that builds user trust and
drives organic acquisition.`;

export async function analyzeKeywords(
  topic: string,
  serpResults: SERPResult[],
  relatedQueries: string[],
): Promise<{
  clusters: KeywordCluster[];
  targets: KeywordTarget[];
  contentGaps: ContentGap[];
}> {
  const serpSummary = serpResults
    .slice(0, 20)
    .map((r, i) => `${i + 1}. [${r.domain}] ${r.title}\n   ${r.snippet}`)
    .join("\n");

  const prompt = `Analyze the following SERP results for the topic "${topic}" and related queries.

SERP Results:
${serpSummary}

Related queries from search results:
${relatedQueries.slice(0, 15).join(", ")}

Tasks:
1. Group keywords into semantic clusters (3-6 clusters). Each cluster needs a primary keyword, supporting keywords, difficulty estimate, and opportunity score (0-100).
2. For each top keyword target (aim for 5-10), provide: slug, suggested H1 title, estimated search volume, difficulty, user intent, related keywords, and content gaps to address.
   Title rules: Clean, direct, informative — no SEO-bait patterns. BANNED: "Ultimate Guide", "Complete Guide", "Everything You Need to Know", "The [X] You Need". Use patterns like "How X Works", "What Is X?", "X vs Y: The Difference", "How to [Action]", "Why X Matters for Y". Max 8 words.
3. Identify 3-5 content gaps — topics that are underserved or missing from current SERP results.

Base difficulty estimates on domain authority signals (big-brand domains = harder). Base volume estimates on query specificity (broad = high, long-tail = low).`;

  const { object } = await generateObject({
    schema: analysisSchema,
    prompt,
    system: SYSTEM_PROMPT,
    modelKey: "GEMINI_3_FLASH",
  });

  return object;
}
