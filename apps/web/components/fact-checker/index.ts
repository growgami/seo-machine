// Re-export types and constants
export type { Highlight } from "./highlightUtils";
export type { FactCheckerSummary } from "./IssuesPanel";
export type { FactVerification, ReplacementSuggestion } from "./VerdictCard";
export type { FactStatus } from "./VerdictFilter";

export { ArticlePane } from "./ArticlePane";
export { HighlightedMarkdown } from "./HighlightedMarkdown";
export { HighlightMark } from "./HighlightMark";
export { HighlightPreviewCard } from "./HighlightPreviewCard";
export { injectHighlights, resolveOverlaps } from "./highlightUtils";
export { IssuesPanel } from "./IssuesPanel";
export { SplitViewLayout } from "./SplitViewLayout";
export type { HighlightRefSetter } from "./useHighlightNavigation";
export {
  HighlightRefsContext,
  useHighlightRefContext,
  useHighlightRefs,
  useHighlightStore,
} from "./useHighlightNavigation";
export { VerdictCard } from "./VerdictCard";
export {
  ALL_STATUSES,
  statusColors,
  statusIcons,
  VerdictFilter,
} from "./VerdictFilter";
