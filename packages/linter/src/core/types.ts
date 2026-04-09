export type LintSeverity = "warning" | "error" | "info";

export interface LintIssue {
  ruleId: string;
  ruleName: string;
  message: string;
  severity: LintSeverity;
  startOffset: number;
  endOffset: number;
  /** Whether this issue can be auto-fixed */
  canFormat?: boolean;
}

export interface LintContext {
  /** Full text content of the document */
  fullText: string;
  /** Index of current block (0-based) */
  blockIndex: number;
  /** All text blocks in document */
  allBlocks: string[];
  /** Rule-specific options from config */
  options?: Record<string, unknown>;
}

export interface LintRule {
  /** Unique identifier for the rule (kebab-case) */
  id: string;
  /** Human-readable name */
  name: string;
  /** Description of what the rule checks */
  description: string;
  /** Default severity level */
  severity: LintSeverity;
  /** Whether the rule is enabled by default */
  defaultEnabled: boolean;
  /** Whether this rule supports auto-formatting */
  canFormat?: boolean;
  /** Default options for the rule */
  options?: Record<string, unknown>;
  /** Check function that returns issues found in the text */
  check: (text: string, context: LintContext) => LintIssue[];
  /** Format function that returns the corrected text for a given issue */
  format?: (text: string, issue: LintIssue) => string;
}

export interface LintConfig {
  /** Map of rule ID to enabled state */
  enabledRules: Record<string, boolean>;
  /** Map of rule ID to custom options */
  ruleOptions: Record<string, Record<string, unknown>>;
}

export interface LintResult {
  issues: LintIssue[];
}

/**
 * Extended context for paragraph-aware rules.
 * Contains information about the paragraph's position and formatting.
 */
export interface ParagraphLintContext extends LintContext {
  /** Whether this paragraph is in the introduction section (before first heading) */
  isIntroductionSection: boolean;
  /** Index within introduction section (0, 1, 2) or -1 if not in intro */
  introductionParagraphIndex: number;
  /** Bold text ranges within the paragraph (relative to plain text) */
  boldRanges: Array<{ start: number; end: number }>;
  /** Paragraph's position in the full document */
  paragraphPosition: { startOffset: number; endOffset: number };
}
