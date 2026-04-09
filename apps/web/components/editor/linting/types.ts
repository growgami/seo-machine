// Linting Types - Extensible architecture for article linting
// Add new rules by implementing the LintRule interface

import type { LexicalNode } from "lexical";

export type LintSeverity = "warning" | "error" | "info";

export interface LintIssue {
  ruleId: string;
  ruleName: string;
  message: string;
  severity: LintSeverity;
  startOffset: number;
  endOffset: number;
  nodeKey: string;
  paragraphIndex?: number;
  /** Whether this specific issue supports auto-formatting (overrides rule-level canFormat) */
  canFormat?: boolean;
}

export interface LintRuleContext {
  /** Full text content of the document */
  fullText: string;
  /** Index of current paragraph (0-based) */
  paragraphIndex: number;
  /** The Lexical node being checked */
  node: LexicalNode;
  /** All root-level nodes in document */
  allNodes: LexicalNode[];
  /** Whether this node is in the introduction section (before first heading) */
  isIntroductionSection: boolean;
  /** Index of this paragraph within the introduction section (0-based), -1 if not in intro */
  introductionParagraphIndex: number;
  /** Whether this is the last paragraph in the introduction section */
  isLastIntroductionParagraph: boolean;
  /** Rule-specific options from config */
  options?: Record<string, unknown>;
}

export interface LintRule {
  /** Unique identifier for the rule */
  id: string;
  /** Human-readable name */
  name: string;
  /** Description of what the rule checks */
  description: string;
  /** Default severity level */
  severity: LintSeverity;
  /** Whether the rule is enabled by default */
  defaultEnabled: boolean;
  /** Whether this rule supports auto-formatting (default: false) */
  canFormat?: boolean;
  /** Configuration options for the rule */
  options?: Record<string, unknown>;
  /** Check function that returns issues found in the text */
  check: (text: string, context: LintRuleContext) => LintIssue[];
  /** Format function that returns the corrected text for a given issue */
  format?: (text: string, issue: LintIssue) => string;
}

export interface LintConfig {
  /** Map of rule ID to enabled state */
  enabledRules: Record<string, boolean>;
  /** Map of rule ID to custom options */
  ruleOptions: Record<string, Record<string, unknown>>;
}

export interface EditorLintState {
  issues: LintIssue[];
  isChecking: boolean;
}

// Re-export for convenience (helps with module resolution)
export const _typeMarker = true;
