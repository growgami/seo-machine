import { generateText } from "ai";

import {
  DEFAULT_MODEL_KEY,
  MODELS,
  type ModelConfig,
} from "../../../ai/consts";
import { getProvider } from "../../../ai/providers";

export interface ChartPlan {
  type: "bar" | "line" | "pie" | "timeline";
  afterHeading: string;
  title: string;
  data: Array<{ label: string; value: number; color?: string }>;
  altText: string;
}

function getModel() {
  const modelConfig = MODELS[DEFAULT_MODEL_KEY] as ModelConfig;
  const provider = getProvider(modelConfig.provider);
  return provider(modelConfig.id);
}

const CHART_PROMPT = `You are a data visualization planner for a financial education publication. Your job is to find REAL numeric data in this article and turn it into chart specifications.

Article Title: {TITLE}

Article:
{ARTICLE}

Return a JSON array of 2-4 chart plans. Each plan:
{
  "type": "bar" | "line" | "pie" | "timeline",
  "afterHeading": "exact ## or ### heading from the article",
  "title": "chart title under 60 chars",
  "data": [{"label": "X", "value": 123}],
  "altText": "accessible chart description, 15-25 words"
}

CRITICAL rules for data values:
- Use DISPLAY-SCALE numbers: billions as 4.17, 140, 188 (not 4170000000). Trillions as 27.6, 13.2 (not 27600000000000).
- The chart renderer auto-formats with B/T/M suffixes. Just use the clean number.
- For percentages (pie charts): use the percent value directly e.g. 63.9, 24.9
- Extract ALL data points for a given metric. A line chart needs 4+ points to be useful.
- Each chart must have at least 3 data points. Skip charts with fewer.

Chart type guidance:
- "bar": comparisons (product A vs product B, different categories). Minimum 3 bars.
- "line": trends over time (market cap growth, volume growth). Minimum 4 points.
- "pie": market share / composition splits. Minimum 3 slices.
- "timeline": use "events" array instead of "data": [{"year":"2022","label":"Title","description":"What happened"}]. Minimum 3 events.

Heading matching:
- "afterHeading" MUST be an exact heading from the article (## or ### prefix stripped)
- Each chart should go after a DIFFERENT heading — spread them through the article
- Never put two charts after the same heading

Return ONLY valid JSON array, no markdown fences. If insufficient data exists, return [].`;

export async function planCharts(
  articleMarkdown: string,
  title: string,
): Promise<ChartPlan[]> {
  const prompt = CHART_PROMPT.replace("{TITLE}", title).replace(
    "{ARTICLE}",
    articleMarkdown.slice(0, 20000),
  );

  let text: string;
  try {
    ({ text } = await generateText({
      model: getModel(),
      prompt,
      temperature: 0.2,
    }));
  } catch (err) {
    console.warn(
      `[ChartPlanner] LLM call failed: ${err instanceof Error ? err.message : err}`,
    );
    return [];
  }

  const cleaned = text
    .replace(/^```(?:json)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();

  try {
    const raw = JSON.parse(cleaned);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (item: unknown) =>
          item &&
          typeof item === "object" &&
          "type" in (item as object) &&
          "afterHeading" in (item as object) &&
          "title" in (item as object) &&
          ("data" in (item as object) || "events" in (item as object)),
      )
      .slice(0, 4) as ChartPlan[];
  } catch {
    console.warn("[ChartPlanner] Failed to parse LLM response as JSON");
    return [];
  }
}
