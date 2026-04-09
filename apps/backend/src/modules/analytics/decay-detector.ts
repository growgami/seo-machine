import { GA4Client } from "./ga4-client";

export interface DecayedArticle {
  slug: string;
  currentViews: number;
  previousViews: number;
  dropPercent: number;
}

/** Compare equal-length rolling 30-day windows to avoid partial-month bias */
function currentPeriodRange(): { start: string; end: string } {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - 30);
  return {
    start: start.toISOString().slice(0, 10),
    end: now.toISOString().slice(0, 10),
  };
}

function previousPeriodRange(): { start: string; end: string } {
  const now = new Date();
  const end = new Date(now);
  end.setDate(end.getDate() - 30);
  const start = new Date(end);
  start.setDate(start.getDate() - 30);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

async function fetchPageViews(range: {
  start: string;
  end: string;
}): Promise<Map<string, number>> {
  const response = await GA4Client.runReport({
    startDate: range.start,
    endDate: range.end,
    dimensions: ["pagePath"],
    metrics: ["screenPageViews"],
    dimensionFilter: {
      filter: {
        fieldName: "pagePath",
        stringFilter: {
          matchType: "BEGINS_WITH",
          value: "/learn/",
        },
      },
    },
  });

  const map = new Map<string, number>();
  const rows =
    ((response as Record<string, unknown>)?.rows as Array<
      Record<string, unknown>
    >) || [];

  for (const row of rows) {
    const dims = (row.dimensionValues as Array<{ value?: string }>) || [];
    const mets = (row.metricValues as Array<{ value?: string }>) || [];
    const path = dims[0]?.value || "";
    const slug = path.replace(/^\/learn\//, "").replace(/\/$/, "");
    if (slug) map.set(slug, Number(mets[0]?.value || 0));
  }

  return map;
}

export async function detectDecayingArticles(
  threshold = 20,
): Promise<DecayedArticle[]> {
  if (!GA4Client.isConfigured()) {
    // Stub: return empty when GA4 not configured
    return [];
  }

  const [current, previous] = await Promise.all([
    fetchPageViews(currentPeriodRange()),
    fetchPageViews(previousPeriodRange()),
  ]);

  const decayed: DecayedArticle[] = [];

  for (const [slug, previousViews] of previous) {
    if (previousViews === 0) continue;
    const currentViews = current.get(slug) ?? 0;
    const dropPercent = ((previousViews - currentViews) / previousViews) * 100;
    if (dropPercent >= threshold) {
      decayed.push({ slug, currentViews, previousViews, dropPercent });
    }
  }

  return decayed.sort((a, b) => b.dropPercent - a.dropPercent);
}
