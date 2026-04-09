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
  "was",
  "one",
  "our",
  "out",
  "get",
  "has",
  "him",
  "his",
  "how",
  "its",
  "may",
  "new",
  "now",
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
  "here",
  "just",
  "like",
  "make",
  "very",
  "your",
  "over",
  "such",
  "only",
  "both",
  "many",
  "most",
]);

// Known technical/product/org entity patterns
const ENTITY_PATTERNS: RegExp[] = [
  /\b(?:Inc|LLC|Ltd|Corp|Co)\b\.?/,
  /\bAPI\b/,
  /\bSDK\b/,
  /\bAI\b/,
  /\bML\b/,
  /\bUI\b/,
  /\bUX\b/,
  /\bCEO|CTO|CFO|COO\b/,
  /\b(?:Q[1-4]|FY)\s*\d{2,4}\b/,
  /\b\d+(?:\.\d+)?%\b/,
  /\$\d+(?:\.\d+)?(?:[KMB]|\s*(?:million|billion|thousand))?\b/i,
];

function extractCapitalizedPhrases(text: string): string[] {
  const phrases: string[] = [];
  // Match sequences of Title-Cased words (2+ words, not at sentence start after period)
  const multiWord = text.matchAll(
    /(?<![.!?]\s)(?:[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/g,
  );
  for (const m of multiWord) {
    const phrase = m[0].trim();
    const words = phrase.split(/\s+/);
    if (words.every((w) => !STOPWORDS.has(w.toLowerCase()))) {
      phrases.push(phrase);
    }
  }
  // Single proper nouns that are all-caps (acronyms 2+ chars)
  const acronyms = text.matchAll(/\b[A-Z]{2,}\b/g);
  for (const m of acronyms) {
    phrases.push(m[0]);
  }
  return phrases;
}

function extractPatternEntities(text: string): string[] {
  const found: string[] = [];
  for (const pattern of ENTITY_PATTERNS) {
    const matches = text.match(new RegExp(pattern.source, "g"));
    if (matches) found.push(...matches);
  }
  return found;
}

export function checkEntityDensity(text: string): {
  entityCount: number;
  entities: string[];
  score: number;
} {
  const wordCount = text.split(/\s+/).filter((w) => w.length > 0).length;

  const capitalizedPhrases = extractCapitalizedPhrases(text);
  const patternEntities = extractPatternEntities(text);

  // Deduplicate
  const seen = new Set<string>();
  const entities: string[] = [];
  for (const e of [...capitalizedPhrases, ...patternEntities]) {
    const key = e.toLowerCase().trim();
    if (key && !seen.has(key)) {
      seen.add(key);
      entities.push(e.trim());
    }
  }

  const entityCount = entities.length;
  const score = wordCount > 0 ? entityCount / (wordCount / 100) : 0;

  return { entityCount, entities, score };
}
