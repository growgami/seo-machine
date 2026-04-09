/**
 * Context extraction utility for lint issues.
 * Extracts surrounding text around an issue for LLM consumption.
 */

/**
 * Represents the text context around an issue location.
 */
export interface TextContext {
  /** Text before the issue (up to contextChars, expanded to word boundaries) */
  before: string;
  /** The exact text at the issue location */
  matched: string;
  /** Text after the issue (up to contextChars, expanded to word boundaries) */
  after: string;
}

/**
 * Check if a character is whitespace (space, newline, tab, etc.)
 */
function isWhitespace(char: string): boolean {
  return /\s/.test(char);
}

/**
 * Extract surrounding text context for an issue at a given offset range.
 *
 * Rules:
 * - Extract up to contextChars before and after the issue
 * - Expand to word boundaries (don't split words mid-character)
 * - Truncate cleanly at document boundaries (no markers)
 *
 * @param text - The full document text
 * @param startOffset - Start offset of the issue (inclusive)
 * @param endOffset - End offset of the issue (exclusive)
 * @param contextChars - Number of context characters to include (default: 30)
 * @returns TextContext with before, matched, and after strings
 */
export function extractContext(
  text: string,
  startOffset: number,
  endOffset: number,
  contextChars: number = 30,
): TextContext {
  // Extract the matched text first
  const matched = text.slice(startOffset, endOffset);

  // Calculate raw bounds for before/after context
  let beforeStart = Math.max(0, startOffset - contextChars);
  let afterEnd = Math.min(text.length, endOffset + contextChars);

  // Expand before context to word boundary
  // If we're not at start and landed mid-word, skip forward to next word boundary
  if (beforeStart > 0 && !isWhitespace(text[beforeStart])) {
    // We're in the middle of a word - scan forward to find whitespace
    let scanPos = beforeStart;
    while (scanPos < startOffset && !isWhitespace(text[scanPos])) {
      scanPos++;
    }
    // Skip the whitespace to start at next word
    while (scanPos < startOffset && isWhitespace(text[scanPos])) {
      scanPos++;
    }
    // Only update if we found a valid position before startOffset
    if (scanPos < startOffset) {
      beforeStart = scanPos;
    } else {
      // If no whitespace found between beforeStart and startOffset,
      // include from beforeStart (partial word is better than nothing)
    }
  }

  // Expand after context to word boundary
  // If we're not at end and we're mid-word at afterEnd, expand to include full word
  if (
    afterEnd < text.length &&
    afterEnd > endOffset &&
    !isWhitespace(text[afterEnd - 1])
  ) {
    // The character before afterEnd is not whitespace, so we might be mid-word
    // Check if the character at afterEnd is also not whitespace
    if (!isWhitespace(text[afterEnd])) {
      // We're mid-word, scan forward to find whitespace (word boundary)
      while (afterEnd < text.length && !isWhitespace(text[afterEnd])) {
        afterEnd++;
      }
    }
  }

  return {
    before: text.slice(beforeStart, startOffset),
    matched,
    after: text.slice(endOffset, afterEnd),
  };
}
