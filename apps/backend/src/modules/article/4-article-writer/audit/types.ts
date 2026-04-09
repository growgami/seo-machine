/**
 * Audit trail types for Step 4 processing.
 *
 * Simplified types after edit-loop and proofreader removal.
 * Captures initial state and summary only (no events or unresolved issues).
 */

/**
 * Captures article state at a specific point in time.
 * Used to track the article before and after edits.
 */
export interface ArticleSnapshot {
  /** The markdown text content */
  text: string;
  /** Word count at capture time */
  wordCount: number;
  /** Timestamp when captured (Date.now()) */
  timestamp: number;
}

/**
 * Summary statistics for the audit trail.
 * Provides quick overview without reading all events.
 */
export interface AuditSummary {
  /** Number of edits successfully applied */
  editsApplied: number;
  /** Number of edit attempts that were skipped */
  editsSkipped: number;
  /** Number of edits that were rolled back due to regression */
  editsRolledBack: number;
  /** Whether the edit loop hit its iteration limit */
  hitLimit: boolean;
  /** Word count before any edits */
  initialWordCount: number;
  /** Word count after all edits */
  finalWordCount: number;
}

/**
 * Complete audit trail for Step 4 processing.
 * Simplified after edit-loop removal - events and unresolvedIssues are always empty.
 */
export interface Step4AuditTrail {
  /** Article state before any edits were applied */
  initialSnapshot: ArticleSnapshot;
  /** All edit events in chronological order (empty - edit loop removed) */
  events: [];
  /** Issues that remain unfixed in the final output (empty - edit loop removed) */
  unresolvedIssues: [];
  /** Summary statistics for quick overview */
  summary: AuditSummary;
}
