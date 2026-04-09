import type { GuardrailIssue, GuardrailResult } from "./compliance";

export function checkPlagiarism(
  content: string,
  sources: { url: string; text: string }[],
): GuardrailResult {
  const issues: GuardrailIssue[] = [];

  if (sources.length === 0) {
    return { passed: true, issues: [] };
  }

  // Extract sentences from the article (>20 chars to skip trivial matches)
  const sentences = content
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  for (const sentence of sentences) {
    const normalizedSentence = normalize(sentence);

    for (const source of sources) {
      const normalizedSource = normalize(source.text);

      // Check for exact substring match (verbatim copy)
      if (normalizedSource.includes(normalizedSentence)) {
        issues.push({
          type: "plagiarism",
          severity: "error",
          message: `Verbatim match found from ${source.url}`,
          context: sentence.slice(0, 100),
          suggestion: "Rewrite this passage in original language.",
        });
        break; // One match per sentence is enough
      }
    }
  }

  return {
    passed: issues.filter((i) => i.severity === "error").length === 0,
    issues,
  };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// --- Async interface for XKO-850 ---

export interface PlagiarismMatch {
  source: string;
  similarity: number;
  excerpt: string;
}

export interface PlagiarismResult {
  score: number;
  matches: PlagiarismMatch[];
}

function getSentenceNgrams(text: string, n: number): Set<string> {
  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  const ngrams = new Set<string>();
  for (const sentence of sentences) {
    const words = normalize(sentence)
      .split(/\s+/)
      .filter((w) => w.length > 1);
    for (let i = 0; i <= words.length - n; i++) {
      ngrams.add(words.slice(i, i + n).join(" "));
    }
  }
  return ngrams;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export async function checkPlagiarismAsync(
  text: string,
  sources?: { url: string; text: string }[],
): Promise<PlagiarismResult> {
  if (!sources || sources.length === 0) {
    return { score: 0, matches: [] };
  }

  const articleNgrams = getSentenceNgrams(text, 4);
  const matches: PlagiarismMatch[] = [];

  for (const source of sources) {
    const sourceNgrams = getSentenceNgrams(source.text, 4);
    const similarity = jaccardSimilarity(articleNgrams, sourceNgrams);

    if (similarity > 0.1) {
      // Find the most similar sentence for the excerpt
      const articleSentences = text
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 20);
      let bestExcerpt = articleSentences[0] ?? text.slice(0, 100);
      let bestSentSim = 0;
      for (const sentence of articleSentences) {
        const sentNgrams = getSentenceNgrams(sentence, 3);
        const sim = jaccardSimilarity(sentNgrams, sourceNgrams);
        if (sim > bestSentSim) {
          bestSentSim = sim;
          bestExcerpt = sentence.slice(0, 150);
        }
      }
      matches.push({
        source: source.url,
        similarity: Math.round(similarity * 1000) / 1000,
        excerpt: bestExcerpt,
      });
    }
  }

  matches.sort((a, b) => b.similarity - a.similarity);
  const score =
    matches.length > 0
      ? matches.reduce((sum, m) => sum + m.similarity, 0) / matches.length
      : 0;

  return { score: Math.round(score * 1000) / 1000, matches };
}
