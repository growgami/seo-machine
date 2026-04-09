import * as Sentry from "@sentry/bun";
import { generateText } from "ai";

import { DEFAULT_MODEL_KEY } from "../../../ai";
import { MODELS, type ModelConfig } from "../../../ai/consts";
import { getProvider } from "../../../ai/providers";
import { env } from "../../../env";
import { uploadImage } from "../../../lib/cloudinary";
import {
  generateImage as generateGeminiImage,
  isGeminiImageConfigured,
} from "../../../lib/gemini-images";
import {
  generateImageUrl,
  isTogetherConfigured,
} from "../../../lib/together-images";
import type {
  PublisherAssetManifest,
  PublisherAssetPlanItem,
  PublisherAssetRecord,
} from "./model";
import { planCharts, type ChartPlan } from "./chart-planner";

interface ImagePlacement {
  afterHeading: string;
  description: string;
  prompt: string;
  style: string;
  altText: string;
}

const STYLE_PRESET = "default" as const;

const HOUSE_VISUAL_STYLE = `Use a clean, modern editorial illustration style. Flat shading, restrained palette, no photorealism, no people, no stock-photo aesthetics. Prefer simple geometric metaphors over data charts. Aim for a calm, professional feel suitable for a long-form blog article.`;

function getModel() {
  const modelConfig = MODELS[DEFAULT_MODEL_KEY] as ModelConfig;
  const provider = getProvider(modelConfig.provider);
  return provider(modelConfig.id);
}

function hasCloudinary(): boolean {
  const notPlaceholder = (v?: string) => !!v && v !== "placeholder";
  return !!(
    notPlaceholder(env.CLOUDINARY_API_KEY) &&
    notPlaceholder(env.CLOUDINARY_CLOUD_NAME) &&
    notPlaceholder(env.CLOUDINARY_API_SECRET)
  );
}

function isImageGenerationConfigured(): boolean {
  // Gemini Pro (primary) or Together AI (fallback) — either works
  return isGeminiImageConfigured() || isTogetherConfigured();
}

async function planImagePlacements(
  articleMarkdown: string,
  title: string,
): Promise<ImagePlacement[]> {
  const { text } = await generateText({
    model: getModel(),
    prompt: `You are a visual content strategist for an editorial blog. Analyze this article and create 2-3 detailed image concepts for key sections.

Article Title: ${title}

Article:
${articleMarkdown.slice(0, 15000)}

Return a JSON array:
[
  {
    "afterHeading": "exact ## or ### heading from the article",
    "description": "What the image depicts (20 words)",
    "prompt": "Detailed generation prompt: 60-100 words describing a clean, editorial illustration that visualises the section topic.",
    "style": "editorial",
    "altText": "Accessible description, 10-20 words"
  }
]

${HOUSE_VISUAL_STYLE}

Return ONLY valid JSON array.`,
    temperature: 0.5,
  });

  const cleaned = text
    .replace(/^```(?:json)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();

  try {
    const placements = JSON.parse(cleaned) as ImagePlacement[];
    return placements
      .filter((p) => p.afterHeading && (p.prompt || p.description))
      .slice(0, 4);
  } catch {
    return [];
  }
}

export async function planHeroImage(
  articleMarkdown: string,
  title: string,
): Promise<PublisherAssetPlanItem> {
  const { text } = await generateText({
    model: getModel(),
    prompt: `You are a visual content strategist for an editorial blog. Create a hero cover concept for a long-form article.

Title: ${title}
Article excerpt:
${articleMarkdown.slice(0, 5000)}

Return JSON:
{
  "title": "short title",
  "description": "60-100 words describing a clean editorial hero illustration that visually represents the article's central idea.",
  "altText": "accessible alt text, 10-20 words"
}

${HOUSE_VISUAL_STYLE}

Return JSON only.`,
    temperature: 0.3,
  });

  try {
    const parsed = JSON.parse(
      text.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, ""),
    ) as {
      title?: string;
      description?: string;
      altText?: string;
    };

    return {
      kind: "hero",
      title: parsed.title || title,
      description:
        parsed.description ||
        `Editorial hero illustration for ${title}: a clean, modern composition representing the article's central concept. Calm palette, flat shading, no photorealism.`,
      altText: parsed.altText || `Editorial illustration for ${title}.`,
      aspectRatio: "16:9",
      stylePreset: STYLE_PRESET,
    };
  } catch {
    return {
      kind: "hero",
      title,
      description: `Editorial hero illustration for ${title}: a clean, modern composition representing the article's central concept. Calm palette, flat shading, no photorealism.`,
      altText: `Editorial illustration for ${title}.`,
      aspectRatio: "16:9",
      stylePreset: STYLE_PRESET,
    };
  }
}

export async function planInlineImages(
  articleMarkdown: string,
  title: string,
): Promise<PublisherAssetPlanItem[]> {
  const placements = await planImagePlacements(articleMarkdown, title);
  return placements.map((placement, index) => ({
    kind: "inline",
    title: `${title} inline ${index + 1}`,
    // Use the rich prompt if available, fall back to description
    description: placement.prompt || placement.description,
    altText: placement.altText,
    placementHeading: placement.afterHeading,
    aspectRatio: "4:3",
    stylePreset: STYLE_PRESET,
  }));
}

export async function generateAsset(
  plan: PublisherAssetPlanItem,
  workflowId: string,
  index: number,
): Promise<PublisherAssetRecord | null> {
  if (!isImageGenerationConfigured()) {
    return null;
  }

  // The description field now contains either a rich 60-120 word prompt
  // from the concept extractor, or a basic description as fallback
  const isRichPrompt = (plan.description?.length ?? 0) > 100;
  const prompt = isRichPrompt
    ? `Create an isometric 2.5D illustration in the style of a clean fintech editorial cover. Solid light grey (#EBEBEB) background. Real-world fintech objects (banks, coins, phones, vaults) rendered in flat isometric style. Deep green (#295B4F) and teal (#569F8C) color palette with gold (#C4A862) accents. Thin black outlines on all shapes. FLAT shading only — absolutely no neon glow, no light emission, no halos, no bloom, no gradients, no translucency. Connections as thin flat teal rectangular traces (circuit board style). ${plan.description}. No human figures. No photorealism. No cyberpunk aesthetics.`
    : `Create an isometric 2.5D illustration in the style of a clean fintech editorial cover. Topic: ${plan.description}. Solid light grey (#EBEBEB) background. Isometric fintech objects on an angled grid. Colors: deep green (#295B4F), teal (#569F8C), pale mint (#C8DDD0), white, gold (#C4A862). Thin black outlines on all shapes. FLAT shading only — no neon glow, no light emission, no halos, no bloom, no gradients, no translucency. Clean, muted, architectural feel. No human figures. No photorealism. No cyberpunk aesthetics.`;

  const aspectRatio = plan.aspectRatio ?? "16:9";

  try {
    // Primary: Gemini 3 Pro (nano-banana v2 engine)
    if (isGeminiImageConfigured()) {
      console.log(
        `[ImageInjector] Generating asset ${index} via Gemini Pro (${aspectRatio})`,
      );
      const base64Data = await generateGeminiImage({
        prompt,
        size: "2K",
        aspectRatio,
      });

      // Upload to Cloudinary — data URLs are unusable by Contentful downstream
      if (hasCloudinary()) {
        try {
          const { url } = await uploadImage(base64Data, "image/png", {
            folder: `article-images/${workflowId}`,
          });
          return { ...plan, cloudinaryUrl: url };
        } catch (e) {
          Sentry.captureException(e, {
            tags: { module: "image-injector", asset: index },
          });
          console.warn(
            `[ImageInjector] Cloudinary upload failed for asset ${index}, skipping image`,
          );
        }
      } else {
        console.warn(
          `[ImageInjector] Cloudinary not configured, cannot persist Gemini image for asset ${index}`,
        );
      }
      return null;
    }

    // Fallback: Together AI hosted URL — upload to Cloudinary for permanence
    // (Together AI URLs are temporary and expire)
    if (isTogetherConfigured()) {
      console.log(
        `[ImageInjector] Generating asset ${index} via Together AI FLUX (fallback)`,
      );
      const togetherUrl = await generateImageUrl({
        prompt,
        width: 1344,
        height: 768,
      });

      if (hasCloudinary()) {
        try {
          const { url } = await uploadImage(togetherUrl, "image/png", {
            folder: `article-images/${workflowId}`,
          });
          return { ...plan, cloudinaryUrl: url };
        } catch (e) {
          Sentry.captureException(e, {
            tags: { module: "image-injector", asset: index },
          });
          console.warn(
            `[ImageInjector] Cloudinary upload of Together AI image failed for asset ${index}, skipping`,
          );
          return null;
        }
      }

      // No Cloudinary — Together URL is temporary but better than nothing
      console.warn(
        `[ImageInjector] Cloudinary not configured, Together AI URL for asset ${index} is temporary`,
      );
      return { ...plan, cloudinaryUrl: togetherUrl };
    }

    console.warn("[ImageInjector] No image provider configured");
    return null;
  } catch (error) {
    Sentry.captureException(error, { tags: { module: "image-injector" } });
    console.error(
      `[ImageInjector] Asset generation failed: ${error instanceof Error ? error.message : error}`,
    );
  }

  return null;
}

export async function buildAssetManifest(
  articleMarkdown: string,
  title: string,
  workflowId: string,
  onProgress?: (message: string) => void,
): Promise<PublisherAssetManifest> {
  if (!isImageGenerationConfigured()) {
    return { inline: [] };
  }

  onProgress?.("Planning hero image...");
  const heroPlan = await planHeroImage(articleMarkdown, title);
  onProgress?.("Planning inline image placements...");
  const inlinePlans = await planInlineImages(articleMarkdown, title);

  onProgress?.(`Generating ${1 + inlinePlans.length} images in parallel...`);

  const [hero, ...inlineResults] = await Promise.all([
    generateAsset(heroPlan, workflowId, 0),
    ...inlinePlans.map((plan, index) =>
      generateAsset(plan, workflowId, index + 1),
    ),
  ]);

  const inline = inlineResults.filter(
    (asset): asset is PublisherAssetRecord => asset !== null,
  );

  return {
    hero: hero ?? undefined,
    inline,
  };
}

const ALT_TEXT_MAX_LENGTH = 125;

function sanitizeAltText(
  altText: string,
  fallbackTitle: string,
  fallbackHeading?: string,
  keyword?: string,
): string {
  let text = altText?.trim();

  // Replace generic/empty alt text with a descriptive fallback
  if (!text || /^image$/i.test(text)) {
    const parts = [fallbackTitle, fallbackHeading].filter(Boolean);
    text = parts.join(" — ");
  }

  // Inject keyword if available and not already present
  if (keyword && !text.toLowerCase().includes(keyword.toLowerCase())) {
    const candidate = `${text} — ${keyword}`;
    if (candidate.length <= ALT_TEXT_MAX_LENGTH) {
      text = candidate;
    }
  }

  // Truncate to 125 chars, breaking at word boundary
  if (text.length > ALT_TEXT_MAX_LENGTH) {
    text = text
      .slice(0, ALT_TEXT_MAX_LENGTH)
      .replace(/\s+\S*$/, "")
      .trimEnd();
  }

  return text;
}

export function injectInlineAssetsIntoMarkdown(
  markdown: string,
  placements: Array<{
    afterHeading: string;
    altText: string;
    url: string;
    keyword?: string;
    articleTitle?: string;
  }>,
): string {
  const lines = markdown.split("\n");
  const result: string[] = [];
  const matchedIndexes = new Set<number>();

  for (let i = 0; i < lines.length; i++) {
    result.push(lines[i]);

    const trimmed = lines[i].trim();
    for (const placement of placements) {
      const normalize = (value: string) =>
        value
          .replace(/^#{1,6}\s*/, "")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();

      const lineNorm = normalize(trimmed);
      const placementNorm = normalize(placement.afterHeading);

      if (lineNorm && placementNorm && lineNorm === placementNorm) {
        const safeAlt = sanitizeAltText(
          placement.altText,
          placement.articleTitle ?? "Article",
          placement.afterHeading,
          placement.keyword,
        );
        result.push("");
        result.push(`![${safeAlt}](${placement.url})`);
        result.push("");
        matchedIndexes.add(placements.indexOf(placement));
        break;
      }
    }
  }

  // Log unmatched placements for debugging
  for (let pi = 0; pi < placements.length; pi++) {
    if (!matchedIndexes.has(pi)) {
      console.warn(
        `[ImageInjector] No heading match for placement "${placements[pi].afterHeading}" — image skipped`,
      );
    }
  }

  return result.join("\n");
}

export async function injectImages(
  articleMarkdown: string,
  title: string,
  workflowId: string,
  onProgress?: (message: string) => void,
  keyword?: string,
): Promise<string> {
  const manifest = await buildAssetManifest(
    articleMarkdown,
    title,
    workflowId,
    onProgress,
  );

  let result = articleMarkdown;

  // Inject hero image right after the H1 title
  if (manifest.hero?.cloudinaryUrl) {
    onProgress?.("Inserting hero image...");
    const lines = result.split("\n");
    const h1Idx = lines.findIndex((l) => /^# /.test(l.trim()));
    if (h1Idx !== -1) {
      const safeAlt = sanitizeAltText(
        manifest.hero.altText,
        title,
        undefined,
        keyword,
      );
      lines.splice(
        h1Idx + 1,
        0,
        "",
        `![${safeAlt}](${manifest.hero.cloudinaryUrl})`,
        "",
      );
      result = lines.join("\n");
    }
  }

  if (manifest.inline.length === 0) {
    return result;
  }

  onProgress?.(`Inserting ${manifest.inline.length} inline images...`);
  return injectInlineAssetsIntoMarkdown(
    result,
    manifest.inline
      .filter((asset) => asset.placementHeading)
      .map((asset) => ({
        afterHeading: asset.placementHeading!,
        altText: asset.altText,
        url: asset.cloudinaryUrl,
        articleTitle: title,
        keyword,
      })),
  );
}

const CHART_STYLE_PROMPT = `Render a clean, minimal data chart matching the editorial illustration style. Light grey (#EBEBEB) background. Use this exact color palette: deep green (#295B4F) for primary data, teal (#569F8C) for secondary, pale mint (#C8DDD0) for fills, sand (#C4B48E) for accents. Clean sans-serif font, thin lines, no 3D effects, no decorative elements, no gradients. The chart must contain the EXACT data values below — do not approximate. Do NOT include any source text, attribution, watermark, footnote, or "Source:" label anywhere on the chart.`;

function buildChartPrompt(plan: ChartPlan): string {
  const events = (plan as unknown as Record<string, unknown>).events as
    | Array<{ year: string; label: string; description?: string }>
    | undefined;

  let dataDescription: string;

  if (plan.type === "bar") {
    const items = (plan.data ?? [])
      .map((d) => `  ${d.label}: ${d.value}`)
      .join("\n");
    dataDescription = `CHART TYPE: Horizontal bar chart (bars go left to right)
DATA:
${items}
Each bar labeled on the left, value on the right end of the bar.
Bars sorted by value, largest on top.`;
  } else if (plan.type === "line") {
    const items = (plan.data ?? [])
      .map((d) => `  ${d.label}: ${d.value}`)
      .join("\n");
    dataDescription = `CHART TYPE: Line chart with filled area underneath
DATA POINTS (X-axis → Y-axis):
${items}
Smooth line connecting points, filled area below in light green (#C8DDD0 at 50% opacity).
Dot markers at each data point in #1A5C3A. Y-axis labels on left.`;
  } else if (plan.type === "pie") {
    const items = (plan.data ?? [])
      .map((d) => `  ${d.label}: ${d.value}%`)
      .join("\n");
    dataDescription = `CHART TYPE: Donut chart (pie with center hole)
SLICES:
${items}
Colors in order: #1A5C3A, #6AAE84, #C4B48E, #C8DDD0, #8B9E6E
Percentage labels inside each slice (white text). Legend on the right side.`;
  } else if (plan.type === "timeline" && events) {
    const items = events
      .map(
        (e) =>
          `  ${e.year}: ${e.label}${e.description ? ` — ${e.description}` : ""}`,
      )
      .join("\n");
    dataDescription = `CHART TYPE: Vertical timeline (top to bottom)
EVENTS:
${items}
Green dots (#1A5C3A) on a vertical line, year labels on the left, event text on the right.
Alternating dot colors between #1A5C3A and #6AAE84.`;
  } else {
    return "";
  }

  return `${CHART_STYLE_PROMPT}

TITLE: ${plan.title}

${dataDescription}

IMPORTANT: Do NOT include any source text, attribution, watermark, footnote, or "Source:" label anywhere on this chart. The chart should contain only the title, data, axis labels, and legend — nothing else.

Render at high resolution. Clean, professional, immediately readable.`;
}

async function generateChartImage(
  plan: ChartPlan,
  index: number,
): Promise<string | null> {
  const prompt = buildChartPrompt(plan);
  if (!prompt) return null;

  try {
    if (isGeminiImageConfigured()) {
      console.log(
        `[ChartGen] Generating chart ${index} via Gemini Pro (with style refs): "${plan.title}"`,
      );
      const base64Data = await generateGeminiImage({
        prompt,
        size: "2K",
        aspectRatio: "4:3",
        useStyleReferences: true,
      });

      if (hasCloudinary()) {
        try {
          const { url } = await uploadImage(base64Data, "image/png", {
            folder: "article-charts",
          });
          return url;
        } catch {
          console.warn(
            `[ChartGen] Cloudinary upload failed for chart ${index}, skipping`,
          );
        }
      } else {
        console.warn(
          `[ChartGen] Cloudinary not configured, cannot persist chart ${index}`,
        );
      }
      return null;
    }

    // Together AI fallback — upload to Cloudinary for permanence
    if (isTogetherConfigured()) {
      console.log(
        `[ChartGen] Generating chart ${index} via Together AI: "${plan.title}"`,
      );
      const togetherUrl = await generateImageUrl({
        prompt,
        width: 1024,
        height: 768,
      });

      if (hasCloudinary()) {
        try {
          const { url } = await uploadImage(togetherUrl, "image/png", {
            folder: "article-charts",
          });
          return url;
        } catch {
          console.warn(
            `[ChartGen] Cloudinary upload of Together AI chart failed for chart ${index}, skipping`,
          );
          return null;
        }
      }

      console.warn(
        `[ChartGen] Cloudinary not configured, Together AI URL for chart ${index} is temporary`,
      );
      return togetherUrl;
    }

    return null;
  } catch (error) {
    console.error(
      `[ChartGen] Chart generation failed for "${plan.title}": ${error instanceof Error ? error.message : error}`,
    );
    return null;
  }
}

/** Generate a single image for studio reroll — wraps Gemini Pro → Together AI fallback chain */
export async function generateSingleImage(input: {
  workflowId: string;
  prompt: string;
  style: string;
  aspectRatio?: string;
}): Promise<{ url: string; publicId: string }> {
  const plan: PublisherAssetPlanItem = {
    kind: "inline",
    title: "Studio reroll",
    description: input.prompt,
    altText: "",
    aspectRatio: input.aspectRatio ?? "16:9",
    stylePreset: STYLE_PRESET,
  };

  const result = await generateAsset(plan, input.workflowId, 0);
  if (!result?.cloudinaryUrl) {
    throw new Error("Image generation failed — no providers available");
  }
  return { url: result.cloudinaryUrl, publicId: "" };
}

export async function injectCharts(
  articleMarkdown: string,
  title: string,
  onProgress?: (message: string) => void,
): Promise<string> {
  if (!isGeminiImageConfigured() && !isTogetherConfigured()) {
    return articleMarkdown;
  }

  onProgress?.("Planning data charts...");

  let plans: ChartPlan[];
  try {
    plans = await planCharts(articleMarkdown, title);
  } catch (err) {
    console.warn(
      `[ChartGen] Chart planning failed: ${err instanceof Error ? err.message : err}`,
    );
    return articleMarkdown;
  }

  if (plans.length === 0) {
    return articleMarkdown;
  }

  onProgress?.(`Generating ${plans.length} chart image(s) via Gemini Pro...`);

  // Generate chart images in parallel
  const results = await Promise.all(
    plans.map((plan, i) => generateChartImage(plan, i)),
  );

  const placements = plans
    .map((plan, i) => ({ plan, url: results[i] }))
    .filter((r): r is { plan: ChartPlan; url: string } => r.url !== null)
    .map(({ plan, url }) => ({
      afterHeading: plan.afterHeading,
      altText: plan.altText,
      url,
      articleTitle: title,
    }));

  if (placements.length === 0) {
    return articleMarkdown;
  }

  onProgress?.(`Inserting ${placements.length} chart(s) into article...`);
  return injectInlineAssetsIntoMarkdown(articleMarkdown, placements);
}
