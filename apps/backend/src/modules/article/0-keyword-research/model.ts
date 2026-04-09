export interface KeywordTarget {
  keyword: string;
  slug: string;
  suggestedTitle: string;
  searchVolume: "high" | "medium" | "low";
  difficulty: "easy" | "medium" | "hard";
  intent: "informational" | "transactional" | "navigational";
  cluster: string;
  relatedKeywords: string[];
  contentGaps: string[];
}

export interface KeywordCluster {
  name: string;
  primaryKeyword: string;
  keywords: string[];
  avgDifficulty: "easy" | "medium" | "hard";
  opportunity: number; // 0-100
}

export interface SERPResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
}

export interface ContentGap {
  topic: string;
  reason: string;
  existingCoverage: "none" | "partial" | "outdated";
  opportunity: "high" | "medium" | "low";
}

export interface KeywordResearchResult {
  topic: string;
  clusters: KeywordCluster[];
  targets: KeywordTarget[];
  serpResults: SERPResult[];
  contentGaps: ContentGap[];
  timestamp: string;
}
