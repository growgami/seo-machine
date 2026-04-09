/**
 * Position conversion utilities for lint issues.
 * Converts character offsets to line/column positions for LLM consumption.
 */

import { LinesAndColumns } from "lines-and-columns";

/**
 * Represents a position in a document.
 * All values are 1-based for human readability.
 */
export interface Position {
  /** Character offset from start of document (0-based) */
  offset: number;
  /** Line number (1-based) */
  line: number;
  /** Column number within line (1-based) */
  column: number;
}

/**
 * Create a position converter for a given text.
 * Returns a function that converts offsets to positions efficiently.
 *
 * The converter caches the line mapping internally, so creating one
 * converter and calling it multiple times is more efficient than
 * creating a new converter for each offset.
 *
 * @param text - The full document text
 * @returns A function that converts an offset to a Position
 */
export function createPositionConverter(
  text: string,
): (offset: number) => Position {
  const lines = new LinesAndColumns(text);

  return function offsetToPosition(offset: number): Position {
    const location = lines.locationForIndex(offset);

    // If location is null (invalid index), default to line 1, column 1
    if (location === null) {
      return {
        offset,
        line: 1,
        column: 1,
      };
    }

    // Convert from 0-based (library) to 1-based (human-readable)
    return {
      offset,
      line: location.line + 1,
      column: location.column + 1,
    };
  };
}
