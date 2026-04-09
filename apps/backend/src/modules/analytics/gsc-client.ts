import { env } from "../../env";

export interface SearchPerformanceRow {
  slug: string;
  keyword: string;
  position: number;
  clicks: number;
  impressions: number;
  date: string;
}

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string;
}

export function isConfigured(): boolean {
  return !!(
    env.GOOGLE_SERVICE_ACCOUNT_JSON && env.GOOGLE_SEARCH_CONSOLE_PROPERTY
  );
}

/**
 * Fetch search performance for a specific article slug.
 * Stub — real implementation uses googleapis searchconsole v1:
 *   POST https://searchconsole.googleapis.com/webmasters/v3/sites/{siteUrl}/searchAnalytics/query
 */
export async function getSearchPerformance(
  slug: string,
  dateRange: DateRange,
): Promise<SearchPerformanceRow[]> {
  if (!isConfigured()) {
    console.warn("[GSC] Not configured — returning empty search performance");
    return [];
  }

  // TODO: implement with googleapis
  // const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/webmasters.readonly"] })
  // const sc = google.searchconsole({ version: "v1", auth })
  // const res = await sc.searchanalytics.query({ ... })
  console.log(
    `[GSC] getSearchPerformance stub called for slug=${slug}`,
    dateRange,
  );
  return [];
}

/**
 * Get top ranking queries for a specific article.
 */
export async function getTopQueries(
  slug: string,
  limit = 10,
): Promise<SearchPerformanceRow[]> {
  if (!isConfigured()) {
    return [];
  }

  const dateRange: DateRange = {
    start: new Date(Date.now() - 28 * 86400_000).toISOString().slice(0, 10),
    end: new Date().toISOString().slice(0, 10),
  };

  const rows = await getSearchPerformance(slug, dateRange);
  return rows.sort((a, b) => b.clicks - a.clicks).slice(0, limit);
}

export const GSCClient = {
  isConfigured,
  getSearchPerformance,
  getTopQueries,
};
