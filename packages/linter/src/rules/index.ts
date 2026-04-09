import type { LintRule } from "../core/types";

export { boldRequirementsRule } from "./bold-requirements";
export {
  KEYWORD_PREFERENCES,
  type KeywordPreference,
  keywordPreferencesRule,
} from "./keyword-preferences";
// Unfixable rules
export {
  DEFAULT_BANNED_KEYWORDS,
  type NoBannedKeywordsOptions,
  noBannedKeywordsRule,
} from "./no-banned-keywords";
// Fixable rules
export { noDoubleSpacesRule } from "./no-double-spaces";
export { noEmDashRule } from "./no-em-dash";
export { noTrailingSpacesRule } from "./no-trailing-spaces";
// Paragraph-aware rules (unfixable)
export {
  PARAGRAPH_LIMITS,
  paragraphCharacterLimitRule,
} from "./paragraph-character-limit";
export { readabilityScoreRule } from "./readability-score";
export { sentenceWordLimitRule } from "./sentence-word-limit";

import { boldRequirementsRule } from "./bold-requirements";
import { keywordPreferencesRule } from "./keyword-preferences";
import { noBannedKeywordsRule } from "./no-banned-keywords";
// Import rules for builtInRules array
import { noDoubleSpacesRule } from "./no-double-spaces";
import { noEmDashRule } from "./no-em-dash";
import { noTrailingSpacesRule } from "./no-trailing-spaces";
import { paragraphCharacterLimitRule } from "./paragraph-character-limit";
import { readabilityScoreRule } from "./readability-score";
import { sentenceWordLimitRule } from "./sentence-word-limit";

/**
 * Built-in rules array for easy registration
 */
export const builtInRules: LintRule[] = [
  // Fixable rules (order matters for format function)
  noDoubleSpacesRule,
  noTrailingSpacesRule,
  noEmDashRule,
  // Unfixable rules
  noBannedKeywordsRule,
  keywordPreferencesRule,
  // Paragraph-aware rules (unfixable)
  paragraphCharacterLimitRule,
  boldRequirementsRule,
  readabilityScoreRule,
  sentenceWordLimitRule,
];
