import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { env } from "../../env";

let client: BetaAnalyticsDataClient | null = null;

function getClient(): BetaAnalyticsDataClient {
  if (!client) {
    if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON not configured");
    }

    let credentials: Record<string, unknown>;
    try {
      credentials = JSON.parse(
        Buffer.from(env.GOOGLE_SERVICE_ACCOUNT_JSON, "base64").toString(
          "utf-8",
        ),
      );
    } catch {
      throw new Error(
        "GOOGLE_SERVICE_ACCOUNT_JSON contains invalid base64 or JSON",
      );
    }

    client = new BetaAnalyticsDataClient({ credentials });
  }
  return client;
}

export function isConfigured(): boolean {
  return !!(env.GOOGLE_SERVICE_ACCOUNT_JSON && env.GA4_PROPERTY_ID);
}

export async function runReport(params: {
  startDate: string;
  endDate: string;
  dimensions: string[];
  metrics: string[];
  dimensionFilter?: {
    filter: {
      fieldName: string;
      stringFilter: {
        matchType: "EXACT" | "BEGINS_WITH" | "CONTAINS";
        value: string;
      };
    };
  };
}) {
  const analyticsClient = getClient();
  const propertyId = env.GA4_PROPERTY_ID;

  const result = await analyticsClient.runReport({
    property: `properties/${propertyId}`,
    dateRanges: [{ startDate: params.startDate, endDate: params.endDate }],
    dimensions: params.dimensions.map((name) => ({ name })),
    metrics: params.metrics.map((name) => ({ name })),
    dimensionFilter: params.dimensionFilter,
  });

  const response = Array.isArray(result) ? result[0] : result;
  return response;
}

export const GA4Client = {
  isConfigured,
  runReport,
};
