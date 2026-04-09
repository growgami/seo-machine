import type { GuardrailIssue, GuardrailResult } from "./compliance";

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "are",
  "but",
  "not",
  "you",
  "all",
  "can",
  "her",
  "was",
  "one",
  "our",
  "out",
  "day",
  "get",
  "has",
  "him",
  "his",
  "how",
  "its",
  "may",
  "new",
  "now",
  "old",
  "see",
  "two",
  "way",
  "who",
  "did",
  "this",
  "that",
  "with",
  "have",
  "from",
  "they",
  "will",
  "been",
  "more",
  "when",
  "also",
  "than",
  "then",
  "some",
  "what",
  "which",
  "their",
  "said",
  "each",
  "about",
  "into",
  "there",
  "where",
  "while",
  "would",
  "could",
  "should",
  "these",
  "those",
  "being",
  "other",
  "after",
  "before",
]);

export function checkDuplication(
  content: string,
  existingArticles: { title: string; content: string }[],
): GuardrailResult {
  const issues: GuardrailIssue[] = [];

  if (!content || !content.trim()) {
    return { passed: true, issues: [] };
  }

  if (existingArticles.length === 0) {
    return { passed: true, issues: [] };
  }

  const contentTerms = extractTermFrequency(content);

  for (const existing of existingArticles) {
    if (!existing.content || typeof existing.content !== "string") continue;
    const existingTerms = extractTermFrequency(existing.content);
    const similarity = cosineSimilarity(contentTerms, existingTerms);

    if (similarity > 0.8) {
      issues.push({
        type: "duplicate",
        severity: "error",
        message: `Very high similarity (${Math.round(similarity * 100)}%) with "${existing.title}"`,
        suggestion:
          "This article may be a duplicate. Consider a different angle.",
      });
    } else if (similarity > 0.6) {
      issues.push({
        type: "duplicate",
        severity: "warning",
        message: `Moderate similarity (${Math.round(similarity * 100)}%) with "${existing.title}"`,
        suggestion:
          "Consider differentiating this article more from existing content.",
      });
    }
  }

  return {
    passed: issues.filter((i) => i.severity === "error").length === 0,
    issues,
  };
}

function extractTermFrequency(text: string): Map<string, number> {
  const terms = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));

  for (const word of words) {
    terms.set(word, (terms.get(word) || 0) + 1);
  }

  return terms;
}

function cosineSimilarity(
  a: Map<string, number>,
  b: Map<string, number>,
): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  const allTerms = new Set([...a.keys(), ...b.keys()]);

  for (const term of allTerms) {
    const aVal = a.get(term) || 0;
    const bVal = b.get(term) || 0;
    dotProduct += aVal * bVal;
    normA += aVal * aVal;
    normB += bVal * bVal;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dotProduct / denominator;
}
