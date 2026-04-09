import type { ArticleAssessmentData } from "../5-assessment/model";
import type { ArticleWriterData } from "../4-article-writer/model";
import type { FactCheckerData } from "../6-fact-checker/model";
import type { GoogleDocsExportData } from "../7-google-docs/model";
import type { StepDataBase } from "../utils";

import { getBrandConfig } from "../../../db/brand-config-reader";
import { env } from "../../../env";
import { ArticleRepository } from "../db";
import { runStep } from "../utils";
import {
  buildContentfulEditorUrl,
  createDraftEntry,
  isConfigured,
  publishEntry,
  uploadAsset,
  assetLink,
  resolveTopicLinks,
} from "./contentful-client";
import {
  createDraftEntryViaMcp,
  isMcpConfigured,
  uploadAssetViaMcp,
  validateMcpModel,
} from "./contentful-mcp-client";
import {
  buildAssetManifest,
  injectInlineAssetsIntoMarkdown,
} from "./image-injector";
import { PublishedArticleRepository } from "./published-article-repository";
import { convertMarkdownToRichText } from "./rich-text";
import { generateSeoFields } from "./seo";
import { generateCtaBlock, generateUtmLink } from "./utm";
import type { PublisherAssetManifest, PublisherData } from "./model";

export const ContentfulPublisherService = { run };

const STEP = 7;
const WORDS_PER_MINUTE = 200;

interface PublisherRunOptions {
  abortSignal?: AbortSignal;
  pipelineId?: string;
  googleDocsResult?: GoogleDocsExportData;
  publishMode?: "draft" | "live";
}

type PublisherStepData = StepDataBase<PublisherData>;

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 200);
}

function calculateReadTime(markdown: string): number {
  const wordCount = markdown.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

function parseTopics(tags?: string): string[] {
  if (!tags) return [];
  return tags
    .split(",")
    .map((topic) => topic.trim())
    .filter(Boolean);
}

function extractKeyTakeaways(markdown: string): string[] {
  const takeawayMatch = markdown.match(
    /#{1,4}\s*(?:Key\s+)?Takeaways?\s*\n([\s\S]*?)(?=\n#{1,4}\s|$)/i,
  );
  if (takeawayMatch) {
    const lines = takeawayMatch[1]
      .split("\n")
      .map((line) =>
        line
          .replace(/^[-*•]\s*/, "")
          .replace(/^\d+\.\s*/, "")
          .trim(),
      )
      .filter((line) => line.length > 3);
    if (lines.length >= 2) return lines.slice(0, 5);
  }

  const boldMatches = markdown.match(/\*\*([^*]{15,200})\*\*/g);
  if (boldMatches && boldMatches.length >= 2) {
    return boldMatches
      .slice(0, 3)
      .map((match) => match.replace(/\*\*/g, "").trim());
  }

  return [];
}

async function getArticleMarkdown(workflowId: string): Promise<string | null> {
  const hasStep6 = await ArticleRepository.hasStepData(workflowId, 6);
  if (hasStep6) {
    const factCheckerData =
      await ArticleRepository.getStepData<FactCheckerData>(workflowId, 6);
    const content = factCheckerData?.data?.articleContent ?? null;
    if (content) return content;
  }

  const assessmentData =
    await ArticleRepository.getStepData<ArticleAssessmentData>(workflowId, 5);
  const winnerModelKey = assessmentData?.data?.comparison?.winner;
  if (!winnerModelKey) return null;

  try {
    const articleData =
      await ArticleRepository.getModelStepData<ArticleWriterData>(
        workflowId,
        4,
        winnerModelKey,
      );
    return articleData?.data?.article ?? null;
  } catch {
    return null;
  }
}

export async function uploadOneAsset(
  url: string,
  title: string,
): Promise<string> {
  if (env.ARTICLE_PUBLISHER_MODE === "mcp") {
    const result = await uploadAssetViaMcp(url, title);
    const assetId =
      typeof result.assetId === "string"
        ? result.assetId
        : typeof result.id === "string"
          ? result.id
          : "";
    if (!assetId) {
      throw new Error(`MCP upload did not return an asset ID for ${title}`);
    }
    return assetId;
  }

  return uploadAsset(url, title);
}

async function uploadManifestAssets(manifest: PublisherAssetManifest): Promise<{
  heroAssetId?: string;
  inlineAssetIds: string[];
  assetIdsByUrl: Record<string, string>;
}> {
  const assetIdsByUrl: Record<string, string> = {};
  const inlineAssetIds: string[] = [];
  let heroAssetId: string | undefined;

  if (manifest.hero) {
    heroAssetId = await uploadOneAsset(
      manifest.hero.cloudinaryUrl,
      manifest.hero.title,
    );
    manifest.hero.contentfulAssetId = heroAssetId;
  }

  for (const asset of manifest.inline) {
    if (!asset.cloudinaryUrl) continue;
    const assetId = await uploadOneAsset(asset.cloudinaryUrl, asset.title);
    asset.contentfulAssetId = assetId;
    inlineAssetIds.push(assetId);
    assetIdsByUrl[asset.cloudinaryUrl] = assetId;
  }

  return { heroAssetId, inlineAssetIds, assetIdsByUrl };
}

interface PublishValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

function validateBeforePublish(fields: {
  summary?: string;
  metaDescription: string;
  topics: Array<unknown>;
  estimatedTimeToRead: string;
  heroImage?: unknown;
  slug: string;
  title: string;
}): PublishValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  // Summary/description checks
  if (!fields.summary?.trim()) {
    errors.push("Summary is empty — article card will have no description");
  } else if (fields.summary.length < 40) {
    warnings.push(`Summary is very short (${fields.summary.length} chars)`);
  } else if (
    (fields.summary.match(/\d/g) || []).length / fields.summary.length >
    0.1
  ) {
    warnings.push("Summary appears data-heavy — may not read well as subtitle");
  }

  if (!fields.metaDescription?.trim()) {
    errors.push("Meta description is empty — bad for SEO");
  }

  // Topics check
  if (!fields.topics || fields.topics.length === 0) {
    warnings.push("No topics assigned — article won't appear in topic filters");
  }

  // Read time check
  const readTime = parseInt(fields.estimatedTimeToRead, 10);
  if (isNaN(readTime) || readTime < 1) {
    warnings.push("Read time is invalid or zero");
  } else if (readTime > 30) {
    warnings.push(`Read time unusually high: ${readTime} min`);
  }

  // Hero image check
  if (!fields.heroImage) {
    warnings.push("No hero image — article card will have no thumbnail");
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
  };
}

export async function createContentfulDraft(
  fields: Parameters<typeof createDraftEntry>[0],
) {
  if (env.ARTICLE_PUBLISHER_MODE === "mcp") {
    await validateMcpModel();
    return createDraftEntryViaMcp(fields);
  }

  return createDraftEntry(fields);
}

async function run(workflowId: string, options?: PublisherRunOptions) {
  const { pipelineId, googleDocsResult } = options ?? {};

  await runStep(
    {
      workflowId,
      step: STEP,
      runningMessage: "Starting publisher...",
      completeMessage: "Publisher complete.",
    },
    async (ctx) => {
      const metadata = await ArticleRepository.getMetadata(workflowId);
      if (!metadata.title?.trim()) {
        throw new Error("Workflow metadata is missing a title");
      }

      const slug = slugify(metadata.title);
      if (!slug) {
        throw new Error(`Title \"${metadata.title}\" produced an empty slug`);
      }

      const canPublish =
        env.ARTICLE_PUBLISHER_MODE === "mcp"
          ? isMcpConfigured()
          : isConfigured();
      const brand = await getBrandConfig();
      const defaultAuthor = brand.defaultAuthor || brand.brandName;
      const utmLink = generateUtmLink(brand, slug);
      const topics = parseTopics(metadata.tags);
      const articleMarkdown = await getArticleMarkdown(workflowId);
      const readTime = articleMarkdown ? calculateReadTime(articleMarkdown) : 1;
      const keyTakeaways = articleMarkdown
        ? extractKeyTakeaways(articleMarkdown)
        : [];

      if (!canPublish) {
        ctx.updateMessage("Contentful not configured — skipping publish");
        const seoFields = articleMarkdown
          ? generateSeoFields(metadata.title, articleMarkdown)
          : {
              seoTitle: metadata.title,
              seoDescription: "",
              ogTitle: metadata.title,
              ogDescription: "",
            };

        const publisherData: PublisherStepData = {
          data: {
            contentfulStatus: "skipped",
            slug,
            title: metadata.title,
            summary: seoFields.seoDescription,
            utmLink,
            readTime,
            author: defaultAuthor,
            topics,
            keyTakeaways,
            error: "Contentful not configured",
          },
        };

        await ArticleRepository.setStepData(workflowId, STEP, publisherData);
        return;
      }

      if (!articleMarkdown) {
        throw new Error("No article content found for publishing");
      }

      ctx.updateMessage("Planning hero and inline assets...");
      const assetManifest = await buildAssetManifest(
        articleMarkdown,
        metadata.title,
        workflowId,
        ctx.updateMessage,
      );

      const articleWithCta = articleMarkdown + generateCtaBlock(brand, slug);
      const articleWithInlineAssets = injectInlineAssetsIntoMarkdown(
        articleWithCta,
        assetManifest.inline
          .filter((asset) => asset.placementHeading)
          .map((asset) => ({
            afterHeading: asset.placementHeading!,
            altText: asset.altText,
            url: asset.cloudinaryUrl,
          })),
      );

      ctx.updateMessage("Uploading assets to Contentful...");
      const { heroAssetId, inlineAssetIds, assetIdsByUrl } =
        await uploadManifestAssets(assetManifest);

      // Upload ALL Cloudinary images in the markdown — not just manifest ones
      // The orchestrator's injectImages/injectCharts may have added images
      // that aren't in the asset manifest
      ctx.updateMessage("Uploading remaining images to Contentful...");
      const allCloudinaryUrls = [
        ...articleWithInlineAssets.matchAll(
          /https:\/\/res\.cloudinary\.com\/[^\s)]+/g,
        ),
      ].map((m) => m[0]);

      for (const url of allCloudinaryUrls) {
        if (assetIdsByUrl[url]) continue; // already uploaded
        try {
          const title = `Article image ${Object.keys(assetIdsByUrl).length + 1}`;
          const assetId = await uploadOneAsset(url, title);
          assetIdsByUrl[url] = assetId;
          inlineAssetIds.push(assetId);
        } catch (e) {
          console.warn(
            `[Publisher] Failed to upload image to Contentful: ${url}`,
            e instanceof Error ? e.message : e,
          );
        }
      }

      ctx.updateMessage("Converting markdown to Contentful Rich Text...");
      const richText = await convertMarkdownToRichText(
        articleWithInlineAssets,
        {
          assetIdsByUrl,
        },
      );

      // If no hero asset was generated by the manifest, use the first
      // Cloudinary image in the article as the hero
      let finalHeroAssetId = heroAssetId;
      if (!finalHeroAssetId && allCloudinaryUrls.length > 0) {
        const firstUrl = allCloudinaryUrls[0];
        finalHeroAssetId = assetIdsByUrl[firstUrl];
      }

      const seoFields = generateSeoFields(
        metadata.title,
        articleMarkdown,
        metadata.description,
      );
      const summary = seoFields.seoDescription;

      // Pre-publish validation
      const topicLinks = await resolveTopicLinks(topics);
      const validation = validateBeforePublish({
        summary,
        metaDescription: summary,
        topics: topicLinks,
        estimatedTimeToRead: String(readTime),
        heroImage: finalHeroAssetId ? assetLink(finalHeroAssetId) : undefined,
        slug,
        title: metadata.title,
      });

      if (validation.warnings.length > 0) {
        console.warn(
          `[Publisher] Validation warnings:\n  ${validation.warnings.join("\n  ")}`,
        );
      }
      if (!validation.valid) {
        const errorMsg = `Validation issues: ${validation.errors.join("; ")}`;
        console.error(`[Publisher] ${errorMsg}`);
        ctx.updateMessage(errorMsg);
        throw new Error(errorMsg);
      }

      ctx.updateMessage("Creating draft entry in Contentful...");

      const draft = await createContentfulDraft({
        internalName: metadata.title.slice(0, 256),
        slug: slug.slice(0, 256),
        title: metadata.title.slice(0, 256),
        summary,
        content: richText,
        metaDescription: summary,
        heroImage: finalHeroAssetId ? assetLink(finalHeroAssetId) : undefined,
        topics: topicLinks,
        estimatedTimeToRead: String(readTime),
        publishedDate: metadata.publishAt
          ? metadata.publishAt.split("T")[0]
          : new Date().toISOString().split("T")[0],
        contentSource: "Palan AI",
      });

      const plan = buildPublishExecutionPlan(options?.publishMode ?? "draft");
      let finalStatus: "draft" | "published" = "draft";

      if (plan.shouldPublishEntry) {
        ctx.updateMessage("Publishing entry live on Contentful...");
        await publishEntry(draft.entryId);
        finalStatus = "published";
      }

      const docsUrl = googleDocsResult?.documentUrl ?? undefined;

      const publisherData: PublisherStepData = {
        data: {
          contentfulEntryId: draft.entryId,
          contentfulEditorUrl:
            draft.editorUrl || buildContentfulEditorUrl(draft.entryId),
          contentfulStatus: finalStatus,
          slug,
          title: metadata.title,
          summary,
          utmLink,
          readTime,
          author: defaultAuthor,
          topics,
          keyTakeaways,
          heroAssetId: finalHeroAssetId,
          inlineAssetIds,
          assetManifest,
          googleDocsUrl: docsUrl,
          publishedAt: new Date().toISOString(),
        },
      };

      await ArticleRepository.setStepData(workflowId, STEP, publisherData);
      await PublishedArticleRepository.save({
        workflowId,
        pipelineId,
        contentfulEntryId: draft.entryId,
        contentfulEditorUrl:
          draft.editorUrl || buildContentfulEditorUrl(draft.entryId),
        contentfulStatus: finalStatus,
        googleDocsId: googleDocsResult?.documentId,
        googleDocsUrl: docsUrl,
        heroAssetId: finalHeroAssetId,
        inlineAssetIds,
        assetManifest,
        utmLink,
        sourceKeyword: metadata.selectedKeywordTarget?.keyword,
        finalReviewApprovedAt: new Date().toISOString(),
        slug,
        title: metadata.title,
        userId: metadata.userId,
      });

      ctx.updateMessage(
        `Draft entry created: ${draft.entryId} | Slug: ${slug}`,
      );
    },
  );
}

export interface PublishExecutionPlan {
  shouldCreateDraft: boolean;
  shouldPublishEntry: boolean;
  contentfulStatus: "draft" | "published";
}

export function buildPublishExecutionPlan(
  mode: "draft" | "live",
): PublishExecutionPlan {
  return {
    shouldCreateDraft: true,
    shouldPublishEntry: mode === "live",
    contentfulStatus: mode === "live" ? "published" : "draft",
  };
}
