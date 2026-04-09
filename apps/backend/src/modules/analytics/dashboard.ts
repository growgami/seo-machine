import { AnalyticsService } from "./service";
import { GSCClient } from "./gsc-client";
import { detectDecayingArticles } from "./decay-detector";
import type { ArticleMetrics } from "./model";

export interface PerformanceDashboard {
  totalArticles: number;
  totalViews: number;
  avgPosition: number | null;
  decayingCount: number;
  topPerformers: ArticleMetrics[];
}

export async function getPerformanceDashboard(
  dateRange?: { start: string; end: string },
  topN = 5,
): Promise<PerformanceDashboard> {
  const [ga4Data, decayed] = await Promise.all([
    AnalyticsService.getDashboard(dateRange),
    detectDecayingArticles(),
  ]);

  const totalViews = ga4Data.totalPageviews;
  const totalArticles = ga4Data.articles.length;
  const topPerformers = ga4Data.articles.slice(0, topN);

  let avgPosition: number | null = null;

  if (GSCClient.isConfigured() && totalArticles > 0) {
    const slugs = ga4Data.articles.slice(0, 20).map((a) => a.slug);
    const range = dateRange || {
      start: new Date(Date.now() - 28 * 86400_000).toISOString().slice(0, 10),
      end: new Date().toISOString().slice(0, 10),
    };

    const positionResults = await Promise.all(
      slugs.map((slug) => GSCClient.getSearchPerformance(slug, range)),
    );

    const allRows = positionResults.flat();
    if (allRows.length > 0) {
      avgPosition =
        allRows.reduce((sum, r) => sum + r.position, 0) / allRows.length;
    }
  }

  return {
    totalArticles,
    totalViews,
    avgPosition,
    decayingCount: decayed.length,
    topPerformers,
  };
}
