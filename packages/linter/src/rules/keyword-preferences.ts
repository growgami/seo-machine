import type { LintContext, LintIssue, LintRule } from "../core/types";

/**
 * Keyword preference mapping structure
 */
export interface KeywordPreference {
  /** Synonyms to match (case-insensitive) */
  terms: string[];
  /** What to suggest */
  preferred: string;
}

/**
 * Default keyword preferences. This list is intentionally short and
 * brand-neutral — it only enforces plain-English style. Brand-specific
 * terminology (required spellings, acronyms, product names) should be
 * defined in the admin /admin/brand form under "Required Terminology" and
 * injected into the prompt templates at render time via the brand config.
 */
export const KEYWORD_PREFERENCES: KeywordPreference[] = [
  { terms: ["utilise", "utilize"], preferred: "use" },
];

/**
 * Preserve the original casing pattern when making suggestions
 * - ALL CAPS -> ALL CAPS suggestion
 * - Title Case -> Title Case suggestion
 * - lowercase -> lowercase suggestion
 */
function preserveCase(original: string, replacement: string): string {
  if (original.length === 0) return replacement;

  // Check if original is all uppercase
  if (original === original.toUpperCase()) {
    return replacement.toUpperCase();
  }

  // Check if first letter is uppercase (Title Case)
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }

  // Default to lowercase
  return replacement.toLowerCase();
}

export const keywordPreferencesRule: LintRule = {
  id: "keyword-preferences",
  name: "Keyword Preferences",
  description: "Suggests preferred keyword variants",
  severity: "warning",
  defaultEnabled: true,
  canFormat: true,
  options: {},
  check: (text: string, _context: LintContext): LintIssue[] => {
    const issues: LintIssue[] = [];

    for (const pref of KEYWORD_PREFERENCES) {
      for (const term of pref.terms) {
        // Escape special regex characters
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // Case-insensitive whole-word matching
        const regex = new RegExp(`\\b${escaped}\\b`, "gi");
        let match: RegExpExecArray | null;

        // biome-ignore lint/suspicious/noAssignInExpressions: standard regex exec loop
        while ((match = regex.exec(text)) !== null) {
          const suggestion = preserveCase(match[0], pref.preferred);
          issues.push({
            ruleId: "keyword-preferences",
            ruleName: "Keyword Preferences",
            message: `Use "${suggestion}" instead of "${match[0]}"`,
            severity: "warning",
            startOffset: match.index,
            endOffset: match.index + match[0].length,
            canFormat: true,
          });
        }
      }
    }

    return issues;
  },
  format: (text: string, issue: LintIssue): string => {
    // Extract the preferred term from the message: Use "preferred" instead of "original"
    const match = issue.message.match(/^Use "([^"]+)" instead of/);
    if (!match) {
      // Fallback: return text unchanged if message format doesn't match
      return text;
    }
    const preferred = match[1];
    const before = text.slice(0, issue.startOffset);
    const after = text.slice(issue.endOffset);
    return `${before}${preferred}${after}`;
  },
};
