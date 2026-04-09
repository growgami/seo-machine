/**
 * Linter utilities for article writer service integration.
 *
 * Encapsulates the lint-format-lint workflow in reusable helpers that
 * orchestrate the full pipeline with error handling.
 */

import type {
  FormattedLintResult,
  LintConfig,
  LintIssue,
  MarkdownParagraphContext,
  ParagraphLintContext,
  RuleRegistry,
} from "@seo-machine/linter";
import {
  builtInRules,
  createRuleRegistry,
  format,
  formatLintResult,
  lintText,
  parseMarkdownParagraphs,
} from "@seo-machine/linter";

/**
 * Result of the lint-format-lint workflow.
 */
export interface LintFormatResult {
  /** The formatted text (or original if no issues or skipped) */
  formattedText: string;
  /** List of applied fixes with rule ID and iteration number */
  appliedFixes: Array<{ ruleId: string; iteration: number }>;
  /** Remaining unfixable issues formatted for LLM consumption */
  remainingIssues: FormattedLintResult;
  /** Whether linting was skipped due to errors */
  wasSkipped: boolean;
  /** Error message if linting was skipped */
  error?: string;
}

/**
 * Create a rule registry pre-configured with all built-in rules.
 *
 * @returns Configured RuleRegistry with all built-in rules registered
 */
export function createLinterRegistry(): RuleRegistry {
  const registry = createRuleRegistry();
  for (const rule of builtInRules) {
    registry.register(rule);
  }
  return registry;
}

/**
 * Lint markdown content with full paragraph context.
 *
 * Builds ParagraphLintContext for each paragraph to enable paragraph-aware
 * rules (character limits, bold requirements) to work correctly.
 *
 * @param paragraphs - Paragraphs from parseMarkdownParagraphs()
 * @param fullText - The complete markdown text
 * @param registry - Rule registry to use
 * @param config - Optional lint configuration
 * @returns All lint issues found across all paragraphs
 */
export function lintMarkdownParagraphs(
  paragraphs: MarkdownParagraphContext[],
  fullText: string,
  registry: RuleRegistry,
  config?: Partial<LintConfig>,
): LintIssue[] {
  const allIssues: LintIssue[] = [];

  for (let i = 0; i < paragraphs.length; i++) {
    const para = paragraphs[i];
    const paragraphContext: ParagraphLintContext = {
      fullText,
      blockIndex: i,
      allBlocks: paragraphs.map((p) => p.text),
      isIntroductionSection: para.isIntroductionSection,
      introductionParagraphIndex: para.introductionParagraphIndex,
      boldRanges: para.boldRanges,
      paragraphPosition: {
        startOffset: para.position.startOffset,
        endOffset: para.position.endOffset,
      },
    };

    const issues = lintText(para.text, paragraphContext, { registry, config });
    allIssues.push(...issues);
  }

  return allIssues;
}

/**
 * Main orchestration function for lint-format-lint workflow.
 *
 * Flow:
 * 1. Parse markdown into paragraphs
 * 2. Initial lint to find all issues
 * 3. Skip format if no issues found
 * 4. Format to auto-fix fixable issues
 * 5. Re-parse and re-lint formatted text for accurate positions
 * 6. Format remaining issues for LLM consumption
 *
 * @param article - The article markdown text
 * @param registry - Rule registry to use
 * @param config - Optional lint configuration
 * @returns LintFormatResult with formatted text and remaining issues
 */
export function lintAndFormat(
  article: string,
  registry: RuleRegistry,
  config?: Partial<LintConfig>,
): LintFormatResult {
  // Step 1: Parse markdown into paragraphs
  const paragraphs = parseMarkdownParagraphs(article);

  // Step 2: Initial lint to find all issues
  const initialIssues = lintMarkdownParagraphs(
    paragraphs,
    article,
    registry,
    config,
  );

  // Step 3: Skip format if no issues found
  if (initialIssues.length === 0) {
    return {
      formattedText: article,
      appliedFixes: [],
      remainingIssues: formatLintResult([], article),
      wasSkipped: false,
    };
  }

  // Step 4: Format to auto-fix fixable issues
  const formatResult = format(article, { registry, config });

  // Log applied fixes for debugging/audit
  if (formatResult.appliedFixes.length > 0) {
    console.log(
      `[Linter] Auto-fixed ${formatResult.appliedFixes.length} issues:`,
      formatResult.appliedFixes.map((f) => f.ruleId).join(", "),
    );
  }

  // Step 5: Re-parse and re-lint formatted text for accurate positions
  const formattedParagraphs = parseMarkdownParagraphs(formatResult.text);
  const finalIssues = lintMarkdownParagraphs(
    formattedParagraphs,
    formatResult.text,
    registry,
    config,
  );

  // Step 6: Format remaining issues for LLM consumption
  const remainingIssues = formatLintResult(finalIssues, formatResult.text);

  return {
    formattedText: formatResult.text,
    appliedFixes: formatResult.appliedFixes,
    remainingIssues,
    wasSkipped: false,
  };
}

/**
 * Helper to sleep for a given number of milliseconds.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Lint and format with retry-once error handling.
 *
 * On first error: logs, waits 500ms, retries once.
 * On second error: returns original text with wasSkipped=true.
 *
 * @param article - The article markdown text
 * @param registry - Rule registry to use
 * @param config - Optional lint configuration
 * @returns LintFormatResult (with wasSkipped=true if both attempts failed)
 */
export async function lintWithRetry(
  article: string,
  registry: RuleRegistry,
  config?: Partial<LintConfig>,
): Promise<LintFormatResult> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return lintAndFormat(article, registry, config);
    } catch (error) {
      console.error(`[Linter] Attempt ${attempt} failed:`, error);
      if (attempt === 2) {
        // Return original text with skip notice
        return {
          formattedText: article,
          appliedFixes: [],
          remainingIssues: formatLintResult([], article),
          wasSkipped: true,
          error: error instanceof Error ? error.message : "Unknown error",
        };
      }
      // Brief delay before retry
      await sleep(500);
    }
  }

  // TypeScript needs this but it's unreachable
  throw new Error("Unexpected: retry loop exited without returning");
}
