import { GA4Client } from "./ga4-client";
import type { ArticleMetrics, DashboardData } from "./model";

export const AnalyticsService = {
  getArticleMetrics,
  getDashboard,
};

async function getArticleMetrics(
  slug: string,
  dateRange?: { start: string; end: string },
): Promise<ArticleMetrics> {
  if (!GA4Client.isConfigured()) {
    return emptyMetrics(slug, dateRange);
  }

  const range = dateRange || {
    start: "30daysAgo",
    end: "today",
  };

  try {
    const response = await GA4Client.runReport({
      startDate: range.start,
      endDate: range.end,
      dimensions: ["pagePath"],
      metrics: [
        "screenPageViews",
        "totalUsers",
        "averageSessionDuration",
        "bounceRate",
      ],
      dimensionFilter: {
        filter: {
          fieldName: "pagePath",
          stringFilter: {
            matchType: "CONTAINS",
            value: `/learn/${slug}`,
          },
        },
      },
    });

    const row = response?.rows?.[0];
    if (!row) return emptyMetrics(slug, range);

    const metrics = row.metricValues || [];

    // Get UTM conversions separately
    const conversionResponse = await GA4Client.runReport({
      startDate: range.start,
      endDate: range.end,
      dimensions: ["sessionCampaignName"],
      metrics: ["conversions"],
      dimensionFilter: {
        filter: {
          fieldName: "sessionCampaignName",
          stringFilter: {
            matchType: "EXACT",
            value: slug,
          },
        },
      },
    });

    const conversionRow = conversionResponse?.rows?.[0];
    const utmConversions = conversionRow
      ? Number(conversionRow.metricValues?.[0]?.value || 0)
      : 0;

    return {
      slug,
      pageviews: Number(metrics[0]?.value || 0),
      uniquePageviews: Number(metrics[1]?.value || 0),
      avgTimeOnPage: Number(metrics[2]?.value || 0),
      bounceRate: Number(metrics[3]?.value || 0),
      utmConversions,
      dateRange: range,
    };
  } catch (error) {
    console.error(
      `[Analytics] Error fetching metrics for ${slug}:`,
      error instanceof Error ? error.message : error,
    );
    return emptyMetrics(slug, range);
  }
}

async function getDashboard(dateRange?: {
  start: string;
  end: string;
}): Promise<DashboardData> {
  if (!GA4Client.isConfigured()) {
    return emptyDashboard(dateRange);
  }

  const range = dateRange || {
    start: "30daysAgo",
    end: "today",
  };

  try {
    const response = await GA4Client.runReport({
      startDate: range.start,
      endDate: range.end,
      dimensions: ["pagePath"],
      metrics: [
        "screenPageViews",
        "totalUsers",
        "averageSessionDuration",
        "bounceRate",
      ],
      dimensionFilter: {
        filter: {
          fieldName: "pagePath",
          stringFilter: {
            matchType: "CONTAINS",
            value: "/learn/",
          },
        },
      },
    });

    const articles: ArticleMetrics[] = (
      ((response as Record<string, unknown>)?.rows as Array<
        Record<string, unknown>
      >) || []
    ).map((row) => {
      const dimValues =
        (row.dimensionValues as Array<{ value?: string }>) || [];
      const metValues = (row.metricValues as Array<{ value?: string }>) || [];
      const path = dimValues[0]?.value || "";
      const slug = path.replace(/^\/learn\//, "").replace(/\/$/, "");

      return {
        slug,
        pageviews: Number(metValues[0]?.value || 0),
        uniquePageviews: Number(metValues[1]?.value || 0),
        avgTimeOnPage: Number(metValues[2]?.value || 0),
        bounceRate: Number(metValues[3]?.value || 0),
        utmConversions: 0, // Would need separate query per article
        dateRange: range,
      };
    });

    // Sort by pageviews descending
    articles.sort((a, b) => b.pageviews - a.pageviews);

    const totalPageviews = articles.reduce((s, a) => s + a.pageviews, 0);

    return {
      articles,
      totalPageviews,
      totalConversions: 0,
      topPerformer: articles[0],
      dateRange: range,
    };
  } catch (error) {
    console.error(
      `[Analytics] Error fetching dashboard:`,
      error instanceof Error ? error.message : error,
    );
    return emptyDashboard(range);
  }
}

function emptyMetrics(
  slug: string,
  dateRange?: { start: string; end: string },
): ArticleMetrics {
  return {
    slug,
    pageviews: 0,
    uniquePageviews: 0,
    avgTimeOnPage: 0,
    bounceRate: 0,
    utmConversions: 0,
    dateRange: dateRange || { start: "30daysAgo", end: "today" },
  };
}

function emptyDashboard(dateRange?: {
  start: string;
  end: string;
}): DashboardData {
  return {
    articles: [],
    totalPageviews: 0,
    totalConversions: 0,
    dateRange: dateRange || { start: "30daysAgo", end: "today" },
  };
}
