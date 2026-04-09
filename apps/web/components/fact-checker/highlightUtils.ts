import type { FactStatus } from "./VerdictFilter";

/**
 * Represents a highlight to be injected into markdown text.
 */
export interface Highlight {
  factId: string;
  sourceSpan: string;
  status: FactStatus;
}

/**
 * Severity priority for overlap resolution (highest to lowest severity).
 * When spans overlap, the more severe verdict wins.
 */
const SEVERITY_ORDER: FactStatus[] = [
  "False",
  "Misleading",
  "Mostly True",
  "True",
  "Unverifiable",
];

/**
 * Get severity index for a status (lower index = higher severity).
 */
function getSeverityIndex(status: FactStatus): number {
  const index = SEVERITY_ORDER.indexOf(status);
  return index === -1 ? SEVERITY_ORDER.length : index;
}

/**
 * Escape a string for safe HTML attribute/content interpolation.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Escape a string for use in a RegExp.
 */
function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Find a sourceSpan in markdown text, handling cases where the sourceSpan
 * is plain text but the markdown contains inline formatting characters.
 *
 * @returns Match position and length, or null if not found.
 */
function findSpanInMarkdown(
  markdown: string,
  sourceSpan: string,
): { index: number; length: number } | null {
  // Pass 1: exact match (fast path)
  const exactIndex = markdown.indexOf(sourceSpan);
  if (exactIndex !== -1) {
    return { index: exactIndex, length: sourceSpan.length };
  }

  // Pass 2: fuzzy match allowing optional inline markdown chars between words
  const words = sourceSpan.split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;

  const escapedWords = words.map(escapeRegExp);
  // Allow optional formatting chars and whitespace between words
  const inner = escapedWords.join("[*_~`]{0,3}\\s+[*_~`]{0,3}");
  // Allow optional leading/trailing formatting chars
  const pattern = `[*_~\`]{0,3}${inner}[*_~\`]{0,3}`;

  try {
    const regex = new RegExp(pattern);
    const match = regex.exec(markdown);
    if (match) {
      return { index: match.index, length: match[0].length };
    }
  } catch {
    // If regex construction fails, fall through to null
  }

  return null;
}

/**
 * Check if two spans overlap in the text.
 * Spans overlap if one contains part or all of the other.
 * Uses markdown-aware span finding for resilience to formatting differences.
 */
function spansOverlap(text: string, span1: string, span2: string): boolean {
  const match1 = findSpanInMarkdown(text, span1);
  const match2 = findSpanInMarkdown(text, span2);

  if (!match1 || !match2) {
    return false;
  }

  const end1 = match1.index + match1.length;
  const end2 = match2.index + match2.length;

  // Check if ranges overlap
  return match1.index < end2 && match2.index < end1;
}

/**
 * Resolve overlapping highlights by keeping only the most severe verdict.
 * When two spans overlap in the text, the one with higher severity wins.
 *
 * @param highlights - Array of highlights to check for overlaps
 * @param text - The text in which to check for overlaps
 * @returns Filtered array with no overlapping spans
 */
export function resolveOverlaps(
  highlights: Highlight[],
  text: string,
): Highlight[] {
  if (highlights.length === 0) return [];

  // Sort by severity (highest first)
  const sorted = [...highlights].sort(
    (a, b) => getSeverityIndex(a.status) - getSeverityIndex(b.status),
  );

  const result: Highlight[] = [];

  for (const highlight of sorted) {
    // Check if this highlight overlaps with any already-selected highlight
    const overlapsWithSelected = result.some((selected) =>
      spansOverlap(text, highlight.sourceSpan, selected.sourceSpan),
    );

    if (!overlapsWithSelected) {
      result.push(highlight);
    }
  }

  return result;
}

/**
 * Inject highlight markers into markdown text.
 * Transforms sourceSpan text into <highlight> elements with data attributes.
 *
 * @param markdown - The original markdown text
 * @param highlights - Array of highlights to inject
 * @returns Transformed markdown with highlight markers
 */
export function injectHighlights(
  markdown: string,
  highlights: Highlight[],
): string {
  if (highlights.length === 0) return markdown;

  // First resolve any overlaps
  const resolved = resolveOverlaps(highlights, markdown);

  // Sort by sourceSpan length descending (longest first for accurate replacement)
  // This prevents shorter spans from being replaced first and breaking longer ones
  const sorted = [...resolved].sort(
    (a, b) => b.sourceSpan.length - a.sourceSpan.length,
  );

  let result = markdown;

  for (const highlight of sorted) {
    const { factId, sourceSpan, status } = highlight;

    // Find the span using markdown-aware matching
    const match = findSpanInMarkdown(result, sourceSpan);

    if (match) {
      // Wrap the actual matched text (which may include markdown formatting chars)
      const matchedText = result.substring(
        match.index,
        match.index + match.length,
      );
      const marker = `<highlight data-fact-id="${escapeHtml(factId)}" data-status="${escapeHtml(status)}">${escapeHtml(matchedText)}</highlight>`;

      // Replace only the first occurrence
      result =
        result.substring(0, match.index) +
        marker +
        result.substring(match.index + match.length);
    }
  }

  return result;
}
