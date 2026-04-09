import type { LintContext, LintIssue, LintRule } from "../core/types";

/**
 * Rule to calculate and report Flesch-Kincaid readability score.
 *
 * Not fixable — informational only.
 * Target: Grade 8-10 for B2B content (score 60-70).
 */
export const readabilityScoreRule: LintRule = {
  id: "readability-score",
  name: "Readability Score",
  description:
    "Reports Flesch-Kincaid readability grade level. Target: Grade 8-10 for B2B.",
  severity: "info",
  defaultEnabled: true,
  check: (text: string, _context: LintContext): LintIssue[] => {
    // Strip markdown formatting for analysis
    const plain = text
      .replace(/^#{1,6}\s+.*$/gm, "") // headings
      .replace(/\*\*([^*]+)\*\*/g, "$1") // bold
      .replace(/\*([^*]+)\*/g, "$1") // italic
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links
      .replace(/`[^`]+`/g, "") // inline code
      .replace(/```[\s\S]*?```/g, "") // code blocks
      .replace(/^\s*[-*]\s+/gm, "") // list markers
      .replace(/^\s*\d+\.\s+/gm, "") // ordered list markers
      .trim();

    if (plain.length < 100) return []; // Too short to analyze

    const sentences = plain
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const words = plain.split(/\s+/).filter((w) => w.length > 0);

    if (sentences.length === 0 || words.length === 0) return [];

    const syllableCount = words.reduce(
      (sum, word) => sum + countSyllables(word),
      0,
    );
    const avgWordsPerSentence = words.length / sentences.length;
    const avgSyllablesPerWord = syllableCount / words.length;

    // Flesch-Kincaid Grade Level
    const gradeLevel =
      0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;

    // Flesch Reading Ease
    const readingEase =
      206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;

    const grade = Math.round(gradeLevel * 10) / 10;
    const ease = Math.round(readingEase * 10) / 10;

    const issues: LintIssue[] = [];

    if (grade > 12) {
      issues.push({
        ruleId: "readability-score",
        ruleName: "Readability Score",
        severity: "info",
        message: `Readability: Grade ${grade} (Flesch Ease: ${ease}). Content is too complex — target Grade 8-10 for B2B audiences.`,
        startOffset: 0,
        endOffset: 0,
      });
    } else if (grade > 10) {
      issues.push({
        ruleId: "readability-score",
        ruleName: "Readability Score",
        severity: "info",
        message: `Readability: Grade ${grade} (Flesch Ease: ${ease}). Slightly complex — consider simplifying some sentences.`,
        startOffset: 0,
        endOffset: 0,
      });
    }

    return issues;
  },
  format: (text: string): string => text,
};

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;

  let count = 0;
  const vowels = "aeiouy";
  let prevVowel = false;

  for (const char of w) {
    const isVowel = vowels.includes(char);
    if (isVowel && !prevVowel) count++;
    prevVowel = isVowel;
  }

  // Adjust for silent e
  if (w.endsWith("e") && count > 1) count--;
  // Adjust for -le ending
  if (w.endsWith("le") && w.length > 2 && !vowels.includes(w[w.length - 3])) {
    count++;
  }

  return Math.max(1, count);
}
