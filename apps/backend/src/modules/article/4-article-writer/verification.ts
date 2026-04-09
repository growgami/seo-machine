/**
 * Verification stage for lint-format-lint workflow with issue count delta tracking.
 *
 * This module wraps the lint-format-lint pipeline and computes issue count deltas
 * to detect regressions (positive delta) or improvements (negative delta).
 * Used by the edit-verify loop in Phase 3.
 */

import type { FormattedLintResult } from "@seo-machine/linter";
import {
  format,
  formatLintResult,
  parseMarkdownParagraphs,
} from "@seo-machine/linter";

import { createLinterRegistry, lintMarkdownParagraphs } from "./linter-utils";

/** Maximum number of edit-verify iterations before stopping */
export const MAX_ITERATIONS = 20;

/**
 * Result of the verification stage.
 */
export interface VerificationResult {
  /** The text after lint-format-lint pipeline */
  text: string;
  /** Issue count before formatting */
  issuesBefore: number;
  /** Issue count after formatting */
  issuesAfter: number;
  /** Positive = regression, negative = improvement, 0 = unchanged */
  issueDelta: number;
  /** Formatted result for queue building */
  lintResult: FormattedLintResult;
  /** True if iteration limit would be reached */
  hitLimit: boolean;
}

/**
 * Run verification stage: lint-format-lint with issue count delta tracking.
 *
 * Flow:
 * 1. Parse markdown and lint to get issuesBefore
 * 2. Format to auto-fix fixable issues
 * 3. Re-parse and re-lint for issuesAfter
 * 4. Compute delta and format result
 * 5. Check iteration limit
 *
 * @param text - The markdown text to verify
 * @param iteration - Current iteration number (0-based, defaults to 0)
 * @returns VerificationResult with issue counts, delta, and limit status
 */
export function verify(text: string, iteration = 0): VerificationResult {
  const registry = createLinterRegistry();

  // Step 1: Parse markdown and lint to get issuesBefore
  const initialParagraphs = parseMarkdownParagraphs(text);
  const initialIssues = lintMarkdownParagraphs(
    initialParagraphs,
    text,
    registry,
  );
  const issuesBefore = initialIssues.length;

  // Step 2: Format to auto-fix fixable issues
  const formatResult = format(text, { registry });
  const formattedText = formatResult.text;

  // Step 3: Re-parse and re-lint for issuesAfter
  const finalParagraphs = parseMarkdownParagraphs(formattedText);
  const finalIssues = lintMarkdownParagraphs(
    finalParagraphs,
    formattedText,
    registry,
  );
  const issuesAfter = finalIssues.length;

  // Step 4: Compute delta and format result
  const issueDelta = issuesAfter - issuesBefore;
  const lintResult = formatLintResult(finalIssues, formattedText);

  // Step 5: Check iteration limit
  const hitLimit = iteration + 1 >= MAX_ITERATIONS;

  return {
    text: formattedText,
    issuesBefore,
    issuesAfter,
    issueDelta,
    lintResult,
    hitLimit,
  };
}
