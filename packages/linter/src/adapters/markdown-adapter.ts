import type { Heading, Paragraph, PhrasingContent, Root } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString as mdastToString } from "mdast-util-to-string";

/**
 * Context for a parsed markdown paragraph.
 * Contains information about position, formatting, and introduction section status.
 */
export interface MarkdownParagraphContext {
  /** Plain text content of the paragraph */
  text: string;
  /** 0-based index of this paragraph in the document */
  paragraphIndex: number;
  /** Whether this paragraph is in the introduction section (before first heading) */
  isIntroductionSection: boolean;
  /** Index within introduction section (0, 1, 2) or -1 if not in intro */
  introductionParagraphIndex: number;
  /** Bold text ranges within the paragraph (relative to plain text) */
  boldRanges: Array<{ start: number; end: number }>;
  /** Paragraph's position in the full document */
  position: { startOffset: number; endOffset: number };
}

/**
 * Recursively extracts bold ranges from paragraph content.
 * Returns ranges relative to plain text output, not raw markdown.
 */
function extractBoldRanges(
  children: PhrasingContent[],
  currentOffset: number,
  ranges: Array<{ start: number; end: number }>,
): number {
  let offset = currentOffset;

  for (const child of children) {
    if (child.type === "strong") {
      const boldStart = offset;
      // Recursively process strong's children to get correct offset
      if ("children" in child) {
        offset = extractBoldRanges(
          child.children as PhrasingContent[],
          offset,
          [],
        );
      }
      const boldEnd = offset;
      ranges.push({ start: boldStart, end: boldEnd });
    } else if ("children" in child) {
      // Recursively process nested content (e.g., emphasis, links)
      offset = extractBoldRanges(
        child.children as PhrasingContent[],
        offset,
        ranges,
      );
    } else if (child.type === "text") {
      offset += child.value.length;
    } else if (child.type === "inlineCode") {
      offset += child.value.length;
    } else if (child.type === "break") {
      offset += 1; // Line break becomes single character in plain text
    } else if (child.type === "image") {
      // Image alt text contributes to plain text
      offset += (child.alt || "").length;
    }
    // Other inline types (html, etc.) don't contribute to plain text
  }

  return offset;
}

/**
 * Parse markdown document into paragraph contexts.
 * Identifies paragraphs, their positions, bold regions, and introduction section status.
 *
 * @param markdown - Raw markdown string
 * @returns Array of paragraph contexts with metadata
 */
export function parseMarkdownParagraphs(
  markdown: string,
): MarkdownParagraphContext[] {
  if (!markdown || markdown.trim() === "") {
    return [];
  }

  const tree: Root = fromMarkdown(markdown);
  const paragraphs: MarkdownParagraphContext[] = [];

  let paragraphIndex = 0;
  let introParagraphIndex = 0;
  let foundFirstHeading = false;

  for (const node of tree.children) {
    // Check if this is a heading - marks end of introduction section
    // Skip H1 (depth 1) as it represents the document title, not a section heading
    if (node.type === "heading") {
      const heading = node as Heading;
      if (heading.depth > 1) {
        foundFirstHeading = true;
      }
      continue;
    }

    // Only process paragraph nodes
    if (node.type !== "paragraph") {
      continue;
    }

    const paragraph = node as Paragraph;

    // Extract plain text content
    const text = mdastToString(paragraph);

    // Extract bold ranges relative to plain text
    const boldRanges: Array<{ start: number; end: number }> = [];
    extractBoldRanges(paragraph.children, 0, boldRanges);

    // Get position from AST (mdast provides position info)
    const startOffset = paragraph.position?.start?.offset ?? 0;
    const endOffset = paragraph.position?.end?.offset ?? text.length;

    const context: MarkdownParagraphContext = {
      text,
      paragraphIndex,
      isIntroductionSection: !foundFirstHeading,
      introductionParagraphIndex: foundFirstHeading ? -1 : introParagraphIndex,
      boldRanges,
      position: { startOffset, endOffset },
    };

    paragraphs.push(context);
    paragraphIndex++;

    if (!foundFirstHeading) {
      introParagraphIndex++;
    }
  }

  return paragraphs;
}
