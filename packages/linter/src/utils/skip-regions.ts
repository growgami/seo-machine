/**
 * Skip regions utility for markdown-aware linting
 *
 * Identifies regions of text that should be skipped during linting,
 * such as code blocks, inline code, URLs, and frontmatter.
 */

export type SkipRegionType =
  | "fenced-code"
  | "indented-code"
  | "inline-code"
  | "url"
  | "frontmatter";

export interface SkipRegion {
  start: number;
  end: number;
  type: SkipRegionType;
}

/**
 * Finds all regions in the text that should be skipped during linting.
 *
 * Skip regions include:
 * - Fenced code blocks (``` or ~~~)
 * - Indented code blocks (4+ spaces or tab at line start)
 * - Inline code (`...`)
 * - URLs in markdown links (](...))
 * - Frontmatter (--- at document start)
 *
 * @param text - The text to analyze
 * @returns Array of skip regions sorted by start position
 */
export function findSkipRegions(text: string): SkipRegion[] {
  const regions: SkipRegion[] = [];

  // Frontmatter: --- at document start
  const frontmatterRegex = /^---\n[\s\S]*?\n---/;
  const frontmatterMatch = frontmatterRegex.exec(text);
  if (frontmatterMatch) {
    regions.push({
      start: 0,
      end: frontmatterMatch[0].length,
      type: "frontmatter",
    });
  }

  // Fenced code blocks: ```...``` or ~~~...~~~
  // Match opening fence, any content, closing fence (closing must be at line start)
  const fencedCodeRegex = /^(```|~~~)[^\n]*\n[\s\S]*?^\1/gm;
  let match: RegExpExecArray | null;

  // biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
  while ((match = fencedCodeRegex.exec(text)) !== null) {
    regions.push({
      start: match.index,
      end: match.index + match[0].length,
      type: "fenced-code",
    });
  }

  // Indented code blocks: 4+ spaces or tab at line start
  // Only match lines that are indented (not continuation of list items, etc.)
  const indentedCodeRegex = /^(?: {4}|\t)[^\n]*$/gm;

  // biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
  while ((match = indentedCodeRegex.exec(text)) !== null) {
    const matchIndex = match.index;
    // Check if this is inside a fenced code block
    const inFenced = regions.some(
      (r) =>
        r.type === "fenced-code" && matchIndex >= r.start && matchIndex < r.end,
    );
    if (!inFenced) {
      regions.push({
        start: matchIndex,
        end: matchIndex + match[0].length,
        type: "indented-code",
      });
    }
  }

  // Inline code: `...` (but not across newlines)
  const inlineCodeRegex = /`[^`\n]+`/g;

  // biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
  while ((match = inlineCodeRegex.exec(text)) !== null) {
    const matchIndex = match.index;
    // Check if this is inside a fenced code block
    const inFenced = regions.some(
      (r) =>
        r.type === "fenced-code" && matchIndex >= r.start && matchIndex < r.end,
    );
    if (!inFenced) {
      regions.push({
        start: matchIndex,
        end: matchIndex + match[0].length,
        type: "inline-code",
      });
    }
  }

  // URLs in markdown links: ](...)
  const urlRegex = /\]\([^)]+\)/g;

  // biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
  while ((match = urlRegex.exec(text)) !== null) {
    const matchIndex = match.index;
    // Check if this is inside a fenced code block
    const inFenced = regions.some(
      (r) =>
        r.type === "fenced-code" && matchIndex >= r.start && matchIndex < r.end,
    );
    if (!inFenced) {
      regions.push({
        start: matchIndex,
        end: matchIndex + match[0].length,
        type: "url",
      });
    }
  }

  // Sort by start position
  return regions.sort((a, b) => a.start - b.start);
}

/**
 * Checks if an offset is inside any skip region.
 *
 * @param offset - The character offset to check
 * @param regions - Array of skip regions
 * @returns True if the offset is inside a skip region (inclusive start, exclusive end)
 */
export function isInSkipRegion(offset: number, regions: SkipRegion[]): boolean {
  return regions.some((r) => offset >= r.start && offset < r.end);
}
