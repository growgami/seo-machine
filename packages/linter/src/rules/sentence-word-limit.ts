import type { LintContext, LintIssue, LintRule } from "../core/types";

const MAX_WORDS = 22;

/**
 * Split text into sentences using common sentence-ending punctuation.
 * Returns array of { text, startOffset } for each sentence.
 */
function splitSentences(
  text: string,
): Array<{ text: string; startOffset: number }> {
  const sentences: Array<{ text: string; startOffset: number }> = [];
  // Match sentences ending with . ! ? followed by space or end of string
  // Handles abbreviations poorly but good enough for editorial lint
  const regex = /[^.!?]*[.!?]+(?:\s|$)|[^.!?]+$/g;
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    const trimmed = match[0].trim();
    if (trimmed.length > 0) {
      sentences.push({ text: trimmed, startOffset: match.index });
    }
    match = regex.exec(text);
  }
  return sentences;
}

function countWords(sentence: string): number {
  return sentence.split(/\s+/).filter((w) => w.length > 0).length;
}

export const sentenceWordLimitRule: LintRule = {
  id: "sentence-word-limit",
  name: "Sentence Word Limit",
  description:
    "Flags sentences exceeding 22 words. Shorter sentences are preferred; 22 is the upper limit.",
  severity: "info",
  defaultEnabled: true,
  canFormat: false,
  options: {},
  check: (text: string, _context: LintContext): LintIssue[] => {
    if (text.length === 0) return [];

    const sentences = splitSentences(text);
    const issues: LintIssue[] = [];

    for (const sentence of sentences) {
      const wordCount = countWords(sentence.text);
      if (wordCount > MAX_WORDS) {
        issues.push({
          ruleId: "sentence-word-limit",
          ruleName: "Sentence Word Limit",
          message: `Sentence has ${wordCount} words (max ${MAX_WORDS}). Consider splitting it.`,
          severity: "info",
          startOffset: sentence.startOffset,
          endOffset: sentence.startOffset + sentence.text.length,
          canFormat: false,
        });
      }
    }

    return issues;
  },
};
