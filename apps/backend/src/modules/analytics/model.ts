export interface ArticleMetrics {
  slug: string;
  title?: string;
  pageviews: number;
  uniquePageviews: number;
  avgTimeOnPage: number; // seconds
  bounceRate: number; // 0-1
  utmConversions: number;
  dateRange: { start: string; end: string };
}

export interface DashboardData {
  articles: ArticleMetrics[];
  totalPageviews: number;
  totalConversions: number;
  topPerformer?: ArticleMetrics;
  dateRange: { start: string; end: string };
}
