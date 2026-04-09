import type { List, Node, Root, RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString as mdastToString } from "mdast-util-to-string";

/**
 * Word and character count result.
 */
export interface WordCount {
  /** Number of words (whitespace-separated) */
  words: number;
  /** Total characters including spaces */
  characters: number;
  /** Characters excluding all whitespace */
  charactersNoSpaces: number;
}

/**
 * Extract text from a node, handling lists specially to separate items.
 */
function extractNodeText(node: Node): string {
  // Handle lists: extract each list item separately
  if (node.type === "list") {
    const list = node as List;
    const itemTexts: string[] = [];
    for (const item of list.children) {
      const text = mdastToString(item);
      if (text) {
        itemTexts.push(text);
      }
    }
    return itemTexts.join("\n");
  }

  // All other nodes: use mdast-util-to-string directly
  return mdastToString(node as RootContent);
}

/**
 * Extract plain text from AST with proper block element separation.
 * mdast-util-to-string concatenates without separators, so we handle
 * top-level block elements separately and join with newlines.
 */
function extractPlainText(tree: Root): string {
  const blockTexts: string[] = [];

  for (const node of tree.children) {
    const text = extractNodeText(node);
    if (text) {
      blockTexts.push(text);
    }
  }

  return blockTexts.join("\n");
}

/**
 * Count words and characters in markdown content.
 * Strips markdown syntax (bold, links, headers, etc.) before counting.
 *
 * @param markdown - Raw markdown string
 * @returns Word and character counts based on plain text content
 *
 * @example
 * countWords("**bold** text") // { words: 2, characters: 9, charactersNoSpaces: 8 }
 * countWords("[link](url)")   // { words: 1, characters: 4, charactersNoSpaces: 4 }
 */
export function countWords(markdown: string): WordCount {
  if (!markdown || markdown.trim() === "") {
    return { words: 0, characters: 0, charactersNoSpaces: 0 };
  }

  const tree = fromMarkdown(markdown);
  const plainText = extractPlainText(tree);

  // Handle case where plain text is empty or whitespace after parsing
  if (!plainText || plainText.trim() === "") {
    return { words: 0, characters: 0, charactersNoSpaces: 0 };
  }

  // Split on whitespace, filter empty strings
  const wordArray = plainText.split(/\s+/).filter((word) => word.length > 0);

  return {
    words: wordArray.length,
    characters: plainText.length,
    charactersNoSpaces: plainText.replace(/\s/g, "").length,
  };
}
