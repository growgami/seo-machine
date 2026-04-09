// Standalone fact-checking core logic
// No dependencies on ArticleRepository, ArticleWS, PromptRepository, or runStep
// Used by both the article workflow Step 6 and the standalone fact checker

import type {
  ExtractedFact,
  FactCheckerSummary,
  FactStatus,
  FactVerification,
  ProgressCallback,
} from "./model";
import { z } from "zod";
import Mustache from "mustache";

import { generateText } from "ai";
import { getModel } from "../../ai/providers";
import { traceLLMCall } from "../../lib/langfuse";
import {
  FACT_EXTRACTION_TEMPLATE,
  FACT_VERIFICATION_TEMPLATE,
} from "../article/prompts/defaults";
import { searchWithParallel } from "../article/6-fact-checker/parallel-client";

// Configurable batch size for parallel fact verification to avoid API rate limits
const BATCH_SIZE = 5;

// Chunk size for fact extraction - larger chunks give the model more context
// for identifying truly verifiable claims vs. paraphrased opinions
const CHUNK_SIZE = 60;

// Schema for fact extraction
const factExtractionSchema = z.object({
  facts: z.array(
    z.object({
      sourceSpan: z
        .string()
        .min(10)
        .describe(
          "EXACT verbatim text from article - copy CHARACTER-FOR-CHARACTER",
        ),
      statement: z
        .string()
        .min(10)
        .describe("Clear, verifiable claim (can be rephrased)"),
      searchQuery: z
        .string()
        .min(10)
        .describe("Web search query to verify this claim"),
      context: z.string().describe("Surrounding context for verification"),
      location: z.string().describe("Location in article (e.g., paragraph 3)"),
    }),
  ),
});

// Schema for fact verification
const factVerificationSchema = z.object({
  status: z.enum([
    "True",
    "Mostly True",
    "Misleading",
    "False",
    "Unverifiable",
  ]),
  reasoning: z
    .string()
    .min(50)
    .max(800)
    .describe(
      "Explain WHY this verdict was assigned. Cite sources by number [1], [2], etc.",
    ),
  confidence: z.number().min(0).max(1),
  // VER-04: Extract supporting quotes from sources
  supportingQuotes: z
    .array(
      z.object({
        text: z
          .string()
          .min(10)
          .max(500)
          .describe(
            "Relevant excerpt from source that supports or refutes the claim",
          ),
        sourceIndex: z
          .number()
          .min(1)
          .max(10)
          .describe("Which source (1-10) this quote is from"),
      }),
    )
    .max(5)
    .optional()
    .describe(
      "Key quotes from sources used to determine verdict (up to 5 total)",
    ),
  recommendations: z
    .array(
      z.object({
        replacement: z
          .string()
          .min(10)
          .max(500)
          .describe(
            "Drop-in replacement text for the original claim. Must be grounded in search sources and match surrounding paragraph tone.",
          ),
        sourceIndices: z
          .array(z.number().min(1).max(10))
          .describe("Which search sources (1-based) ground this replacement"),
        confidence: z
          .number()
          .min(0)
          .max(1)
          .describe(
            "How well-supported this replacement is by the cited sources (0-1)",
          ),
        approach: z
          .enum(["correct", "qualify", "soften"])
          .describe(
            "correct = fix factual error, qualify = add missing context/nuance, soften = reduce overstatement",
          ),
      }),
    )
    .optional()
    .describe(
      "2-3 replacement phrasings for non-True facts. OMIT entirely for True facts. Each must be grounded in search sources.",
    ),
});

/**
 * Split article into chunks of specified number of lines.
 * Ensures comprehensive fact extraction across long articles.
 */
function splitIntoChunks(article: string, chunkSize: number): string[] {
  const lines = article.split("\n");

  // If article is smaller than chunk size, return as single chunk
  if (lines.length <= chunkSize) {
    return [article];
  }

  const chunks: string[] = [];
  for (let i = 0; i < lines.length; i += chunkSize) {
    const chunkLines = lines.slice(i, i + chunkSize);
    chunks.push(chunkLines.join("\n"));
  }

  return chunks;
}

/**
 * Strip inline markdown formatting characters from text.
 * Removes bold, italic, strikethrough, and inline code markers
 * so plain-text sourceSpans can match against formatted article text.
 */
function stripInlineMarkdown(text: string): string {
  return text.replace(/(\*{1,3}|_{1,3}|~~|`)/g, "");
}

/**
 * Validate extracted facts by checking if sourceSpan exists in the article.
 * Rejects facts where the sourceSpan cannot be found (LLM paraphrased instead of copying).
 * Uses a two-pass approach: exact match first, then stripped-markdown fallback.
 */
export function validateExtraction(
  article: string,
  facts: ExtractedFact[],
): ExtractedFact[] {
  const strippedArticle = stripInlineMarkdown(article);

  return facts.filter((fact) => {
    if (!fact.sourceSpan) {
      console.warn(`Fact ${fact.id} missing sourceSpan, rejecting`);
      return false;
    }

    // Pass 1: exact match (preserves existing behavior)
    if (article.includes(fact.sourceSpan)) {
      return true;
    }

    // Pass 2: stripped-markdown fallback
    if (strippedArticle.includes(stripInlineMarkdown(fact.sourceSpan))) {
      return true;
    }

    console.warn(
      `sourceSpan not found in article: "${fact.sourceSpan.slice(0, 50)}..."`,
    );
    return false;
  });
}

/**
 * Extract factual claims from an article.
 * Processes the article in chunks for comprehensive coverage,
 * deduplicates by sourceSpan, and assigns sequential IDs.
 */
export async function extractFacts(
  article: string,
  title: string,
  options?: { abortSignal?: AbortSignal; onProgress?: ProgressCallback },
): Promise<ExtractedFact[]> {
  const { abortSignal, onProgress } = options ?? {};

  // Split article into chunks for comprehensive extraction
  const chunks = splitIntoChunks(article, CHUNK_SIZE);
  const totalChunks = chunks.length;

  // Render template with title
  const mainPrompt = Mustache.render(
    FACT_EXTRACTION_TEMPLATE,
    { title: title },
    {},
    { escape: (v: string) => v },
  );

  // Intermediate type for facts before ID assignment
  type RawFact = Omit<ExtractedFact, "id">;
  const allFacts: RawFact[] = [];

  // Process each chunk sequentially to avoid rate limits
  for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
    const chunk = chunks[chunkIndex];
    const chunkNumber = chunkIndex + 1;

    onProgress?.(
      `Processing chunk ${chunkNumber}/${totalChunks} for fact extraction...`,
    );

    // Add chunk context to prompt
    const fullPrompt = `${mainPrompt}

NOTE: This is section ${chunkNumber} of ${totalChunks} from a larger article. Extract verifiable facts from this section only. Do not expect a complete introduction or conclusion in this section.

<ArticleSection>
${chunk}
</ArticleSection>`;

    let object: z.infer<typeof factExtractionSchema> | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        // Use direct generateText + JSON parsing to avoid Gemini structured output issues
        const jsonPrompt = `${fullPrompt}

IMPORTANT: Return your response as a JSON object with this exact structure:
{
  "facts": [
    {
      "sourceSpan": "EXACT verbatim text from article (min 10 chars)",
      "statement": "Clear, verifiable claim (min 10 chars)",
      "searchQuery": "Web search query to verify this claim (min 10 chars)",
      "context": "Surrounding context for verification",
      "location": "Location in article (e.g., paragraph 3)"
    }
  ]
}

Return ONLY valid JSON. No markdown code fences, no explanation — just the JSON object.`;

        const { text } = await generateText({
          model: getModel(),
          prompt: jsonPrompt,
          temperature: 0,
          abortSignal,
        });

        // Parse JSON from text response — handle markdown fences, preamble, and raw JSON
        const fenceMatch =
          text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/) ??
          text.match(/(\{[\s\S]*\})/);
        if (!fenceMatch && !text.includes("{")) {
          throw new Error(
            `Fact extraction response contains no JSON object. Raw text: ${text.slice(0, 200)}`,
          );
        }
        const cleaned = (fenceMatch ? fenceMatch[1] : text).trim();

        const parsed = JSON.parse(cleaned);
        const validated = factExtractionSchema.safeParse(parsed);

        if (!validated.success) {
          console.warn(
            `Fact extraction chunk ${chunkNumber} attempt ${attempt}/3 schema validation failed: ${validated.error.message.slice(0, 100)}`,
          );
          if (attempt === 3) {
            console.warn(
              `Skipping chunk ${chunkNumber} after 3 validation failures`,
            );
          }
          continue;
        }

        object = validated.data;
        break;
      } catch (error) {
        console.warn(
          `Fact extraction chunk ${chunkNumber} attempt ${attempt}/3 failed: ${String(error).slice(0, 100)}`,
        );
        if (attempt === 3) {
          console.warn(`Skipping chunk ${chunkNumber} after 3 failures`);
        }
      }
    }

    if (!object) continue;

    // Add facts from this chunk with chunk context in location
    const chunkFacts: RawFact[] = object.facts.map((fact) => ({
      ...fact,
      location:
        totalChunks > 1
          ? `Section ${chunkNumber}, ${fact.location}`
          : fact.location,
    }));

    allFacts.push(...chunkFacts);
  }

  // Deduplicate facts by sourceSpan (exact match)
  const seenSourceSpans = new Set<string>();
  const uniqueFacts = allFacts.filter((fact) => {
    if (!fact.sourceSpan || seenSourceSpans.has(fact.sourceSpan)) {
      return false;
    }
    seenSourceSpans.add(fact.sourceSpan);
    return true;
  });

  // Cap at 50 facts to keep verification time reasonable (~15-20 min)
  // Prioritize facts from earlier in the article (more important claims)
  const cappedFacts = uniqueFacts.slice(0, 50);

  // Assign unique sequential IDs across all facts
  return cappedFacts.map((fact, index) => ({
    ...fact,
    id: `fact_${index + 1}`,
  }));
}

/**
 * Verify a single fact against web search sources.
 */
export async function verifyFact(
  fact: ExtractedFact,
  index: number,
  total: number,
  options?: { abortSignal?: AbortSignal; onProgress?: ProgressCallback },
): Promise<FactVerification> {
  const { abortSignal, onProgress } = options ?? {};

  // Update progress
  onProgress?.(
    `Verifying fact ${index + 1}/${total}: "${fact.statement.substring(0, 50)}..."`,
  );

  // 1. Search web using Parallel API
  const searchResults = await searchWithParallel(
    fact.statement,
    fact.searchQuery,
  );

  // 2. Format search results as text
  const searchResultsText = searchResults
    .map(
      (source, i) => `
[${i + 1}] ${source.title}
URL: ${source.url}
${source.publishedDate ? `Published: ${source.publishedDate}` : ""}
Excerpt: "${source.snippet}"
`,
    )
    .join("\n");

  // 3. Render template directly with Mustache
  const prompt = Mustache.render(
    FACT_VERIFICATION_TEMPLATE,
    {
      statement: fact.statement,
      context: fact.context,
      searchResultsText,
    },
    {},
    { escape: (v: string) => v },
  );

  // Use direct generateText + JSON parsing to avoid Gemini structured output issues
  const jsonPrompt = `${prompt}

IMPORTANT: Return your response as a JSON object with this exact structure:
{
  "status": "True" | "Mostly True" | "Misleading" | "False" | "Unverifiable",
  "reasoning": "Explain WHY this verdict was assigned. Cite sources by number [1], [2], etc. (50-800 chars)",
  "confidence": 0.0 to 1.0,
  "supportingQuotes": [{"text": "relevant excerpt from source (10-500 chars)", "sourceIndex": 1}],
  "recommendations": [{"replacement": "drop-in replacement text (10-500 chars)", "sourceIndices": [1], "confidence": 0.8, "approach": "correct|qualify|soften"}]
}

Notes:
- supportingQuotes: up to 5 key quotes from sources (optional)
- recommendations: 2-3 replacement phrasings for non-True facts ONLY. OMIT for True facts. (optional)
- Return ONLY valid JSON. No markdown code fences, no explanation.`;

  // Retry verification up to 2 times on transient failures
  let verificationText: string;
  const maxRetries = 2;
  const verifyStart = performance.now();
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await generateText({
        model: getModel(),
        prompt: jsonPrompt,
        temperature: 0,
        abortSignal,
      });
      verificationText = result.text;

      traceLLMCall({
        name: `verifyFact:${fact.id}`,
        model: getModel().modelId,
        input: jsonPrompt.slice(0, 10000),
        output: result.text.slice(0, 5000),
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        durationMs: Math.floor(performance.now() - verifyStart),
        success: true,
        metadata: { factId: fact.id, attempt },
      });

      break;
    } catch (e) {
      if (attempt === maxRetries || abortSignal?.aborted) throw e;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  // biome-ignore lint: verificationText is always assigned after the loop or throws
  verificationText = verificationText!;

  const verifyFenceMatch =
    verificationText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/) ??
    verificationText.match(/(\{[\s\S]*\})/);
  if (!verifyFenceMatch && !verificationText.includes("{")) {
    throw new Error(
      `Fact verification response contains no JSON object for fact ${fact.id}. Raw text: ${verificationText.slice(0, 200)}`,
    );
  }
  const cleanedVerification = (
    verifyFenceMatch ? verifyFenceMatch[1] : verificationText
  ).trim();

  let parsedVerification: unknown;
  try {
    parsedVerification = JSON.parse(cleanedVerification);
  } catch {
    throw new Error(
      `Fact verification JSON parse failed for fact ${fact.id}: ${cleanedVerification.slice(0, 100)}`,
    );
  }
  const validatedVerification =
    factVerificationSchema.safeParse(parsedVerification);

  if (!validatedVerification.success) {
    throw new Error(
      `Fact verification schema validation failed: ${validatedVerification.error.message}`,
    );
  }

  const object = validatedVerification.data;

  // Map supportingQuotes to source URLs for storage (VER-04)
  const sourcesWithQuotes = searchResults.map((source, idx) => {
    // Find quotes attributed to this source (sourceIndex is 1-based)
    const relevantQuotes =
      object.supportingQuotes
        ?.filter((q) => q.sourceIndex === idx + 1)
        .map((q) => q.text) ?? [];

    return {
      ...source,
      // Only add quotes field if there are relevant quotes for this source
      ...(relevantQuotes.length > 0 ? { quotes: relevantQuotes } : {}),
    };
  });

  return {
    fact,
    status: object.status as FactStatus,
    reasoning: object.reasoning,
    sources: sourcesWithQuotes, // Now includes quotes per source
    confidence: object.confidence,
    verifiedAt: Date.now(),
    ...(object.status !== "True" && object.recommendations?.length
      ? {
          recommendations: object.recommendations.map((rec) => ({
            replacement: rec.replacement,
            sourceIndices: rec.sourceIndices,
            confidence: rec.confidence,
            approach: rec.approach as "correct" | "qualify" | "soften",
          })),
        }
      : {}),
  };
}

/**
 * Verify all facts in batches to avoid API rate limits.
 * Returns array of FactVerification results.
 */
export async function verifyAll(
  facts: ExtractedFact[],
  options?: {
    abortSignal?: AbortSignal;
    onProgress?: ProgressCallback;
    batchSize?: number;
  },
): Promise<FactVerification[]> {
  const { abortSignal, onProgress, batchSize = BATCH_SIZE } = options ?? {};
  const verifiedFacts: FactVerification[] = [];

  for (let i = 0; i < facts.length; i += batchSize) {
    const batch = facts.slice(i, i + batchSize);
    const batchNumber = Math.floor(i / batchSize) + 1;
    const totalBatches = Math.ceil(facts.length / batchSize);

    onProgress?.(
      `Processing batch ${batchNumber}/${totalBatches} (facts ${i + 1}-${Math.min(i + batchSize, facts.length)})...`,
    );

    // Process this batch in parallel
    const batchPromises = batch.map((fact, batchIndex) =>
      verifyFact(fact, i + batchIndex, facts.length, {
        abortSignal,
        onProgress,
      }),
    );

    const batchResults = await Promise.allSettled(batchPromises);

    // Collect results from this batch
    batchResults.forEach((result, batchIndex) => {
      const globalIndex = i + batchIndex;

      if (result.status === "fulfilled") {
        verifiedFacts.push(result.value);
      } else {
        console.error(
          `Verification failed for fact ${globalIndex + 1}:`,
          result.reason,
        );

        // Create failed verification entry
        const fallbackFact = facts[globalIndex];
        if (!fallbackFact) return;
        verifiedFacts.push({
          fact: fallbackFact,
          status: "Unverifiable",
          reasoning: "Verification failed due to technical error",
          sources: [],
          confidence: 0,
          verifiedAt: Date.now(),
        });
      }
    });
  }

  return verifiedFacts;
}

/**
 * Calculate summary statistics from verified facts.
 */
export function calculateSummary(
  facts: FactVerification[],
): FactCheckerSummary {
  const totalFacts = facts.length;
  const trueCount = facts.filter((f) => f.status === "True").length;
  const mostlyTrueCount = facts.filter(
    (f) => f.status === "Mostly True",
  ).length;
  const misleadingCount = facts.filter((f) => f.status === "Misleading").length;
  const falseCount = facts.filter((f) => f.status === "False").length;
  const unverifiableCount = facts.filter(
    (f) => f.status === "Unverifiable",
  ).length;

  // Calculate weighted accuracy score
  // True = 100%, Mostly True = 75%, Misleading = 25%, False = 0%, Unverifiable = 50%
  const scoreWeights: Record<FactStatus, number> = {
    True: 1.0,
    "Mostly True": 0.75,
    Misleading: 0.25,
    False: 0.0,
    Unverifiable: 0.5,
  };

  const totalScore = facts.reduce((sum, fact) => {
    return sum + scoreWeights[fact.status];
  }, 0);

  const overallAccuracyScore =
    totalFacts > 0 ? (totalScore / totalFacts) * 100 : 0;

  return {
    totalFacts,
    trueCount,
    mostlyTrueCount,
    misleadingCount,
    falseCount,
    unverifiableCount,
    overallAccuracyScore,
  };
}

/**
 * CoreFactChecker namespace for convenient access to all core functions.
 * Usage: import { CoreFactChecker } from "../../fact-checker/core";
 *        await CoreFactChecker.extractFacts(article, title, options);
 */
export const CoreFactChecker = {
  extractFacts,
  verifyFact,
  verifyAll,
  validateExtraction,
  calculateSummary,
};
