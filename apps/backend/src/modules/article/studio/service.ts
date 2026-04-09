import { redis } from "bun";
import type {
  SaveContentInput,
  StudioImageRecord,
  PublishInput,
  ClaimResolutionRecord,
} from "./types";
import {
  isConfigured,
  buildContentfulEditorUrl,
  assetLink,
  entryLink,
  publishEntry,
} from "../7-publisher/contentful-client";
import type { ContentfulEntryFields } from "../7-publisher/model";
import { isMcpConfigured } from "../7-publisher/contentful-mcp-client";
import { convertMarkdownToRichText } from "../7-publisher/rich-text";
import {
  buildPublishExecutionPlan,
  uploadOneAsset,
  createContentfulDraft,
} from "../7-publisher/service";
import { env } from "../../../env";
import type { ArticleStudioSnapshot } from "./types";
import { buildStudioSnapshot } from "./snapshot";

const STUDIO_TTL = 7 * 24 * 60 * 60; // 7 days

export interface ResolvedPublishPayload {
  content: string;
  seo: PublishInput["seo"];
  heroImageUrl: string | undefined;
  inlineImageUrls: string[];
  publishMode: "draft" | "live";
}

export function buildResolvedPublishPayload(input: {
  content: string;
  images: Array<{
    url: string;
    alt?: string;
    type: string;
    index?: number;
    afterHeading?: string;
  }>;
  seo: PublishInput["seo"];
  publishMode?: "draft" | "live";
}): ResolvedPublishPayload {
  const heroImage = input.images.find((img) => img.type === "hero");
  const inlineImages = input.images.filter((img) => img.type !== "hero");
  const inlineImageUrls = inlineImages
    .filter((img) => !!img.url)
    .map((img) => img.url);

  return {
    content: input.content,
    seo: input.seo,
    heroImageUrl: heroImage?.url,
    inlineImageUrls,
    publishMode: input.publishMode ?? "draft",
  };
}

export class StudioService {
  async saveContent(input: SaveContentInput): Promise<void> {
    const key = `studio:${input.workflowId}:content`;
    await redis.set(
      key,
      JSON.stringify({
        content: input.content,
        title: input.title,
        subtitle: input.subtitle,
        metaDescription: input.metaDescription,
        updatedAt: new Date().toISOString(),
      }),
      "EX",
      STUDIO_TTL,
    );
  }

  async getContent(workflowId: string): Promise<{
    content: string;
    title?: string;
    subtitle?: string;
    metaDescription?: string;
  } | null> {
    const raw = await redis.get(`studio:${workflowId}:content`);
    return raw ? JSON.parse(raw) : null;
  }

  async saveImages(
    workflowId: string,
    images: StudioImageRecord[],
  ): Promise<void> {
    await redis.set(
      `studio:${workflowId}:images`,
      JSON.stringify(images),
      "EX",
      STUDIO_TTL,
    );
  }

  async getImages(workflowId: string): Promise<StudioImageRecord[] | null> {
    const raw = await redis.get(`studio:${workflowId}:images`);
    return raw ? JSON.parse(raw) : null;
  }

  async updateImage(
    workflowId: string,
    imageIndex: number,
    updates: {
      url: string;
      alt?: string;
      prompt?: string;
      style?: string;
    },
  ): Promise<void> {
    const images = (await this.getImages(workflowId)) ?? [];
    const idx = images.findIndex((i) => i.index === imageIndex);
    if (idx === -1) {
      // Upsert: create entry if not found (e.g., after reroll generates a new image)
      images.push({ index: imageIndex, ...updates } as (typeof images)[number]);
    } else {
      images[idx] = { ...images[idx], ...updates };
    }
    await this.saveImages(workflowId, images);
  }

  async removeImage(workflowId: string, imageIndex: number): Promise<void> {
    const images = await this.getImages(workflowId);
    if (!images) throw new Error("No images found for workflow");
    await this.saveImages(
      workflowId,
      images.filter((i) => i.index !== imageIndex),
    );
  }

  async saveSeoMetadata(
    workflowId: string,
    seo: PublishInput["seo"],
  ): Promise<void> {
    await redis.set(
      `studio:${workflowId}:seo`,
      JSON.stringify(seo),
      "EX",
      STUDIO_TTL,
    );
  }

  async getSeoMetadata(
    workflowId: string,
  ): Promise<PublishInput["seo"] | null> {
    const raw = await redis.get(`studio:${workflowId}:seo`);
    return raw ? JSON.parse(raw) : null;
  }

  async saveConfig(
    workflowId: string,
    config: Record<string, unknown>,
  ): Promise<void> {
    await redis.set(
      `studio:${workflowId}:config`,
      JSON.stringify(config),
      "EX",
      STUDIO_TTL,
    );
  }

  async getConfig(workflowId: string): Promise<Record<string, unknown> | null> {
    const raw = await redis.get(`studio:${workflowId}:config`);
    return raw ? JSON.parse(raw) : null;
  }

  async saveClaimResolutions(
    workflowId: string,
    resolutions: ClaimResolutionRecord[],
  ): Promise<void> {
    await redis.set(
      `studio:${workflowId}:claim-resolutions`,
      JSON.stringify(resolutions),
      "EX",
      STUDIO_TTL,
    );
  }

  async getClaimResolutions(
    workflowId: string,
  ): Promise<ClaimResolutionRecord[] | null> {
    const raw = await redis.get(`studio:${workflowId}:claim-resolutions`);
    return raw ? JSON.parse(raw) : null;
  }

  async getSnapshot(workflowId: string): Promise<ArticleStudioSnapshot> {
    return buildStudioSnapshot(workflowId, this);
  }

  async publish(input: PublishInput): Promise<{
    entryId: string;
    editorUrl?: string;
    contentfulStatus: "draft" | "published";
  }> {
    // Guard: reject publish with missing required fields
    if (!input.content.trim()) {
      throw new Error("Cannot publish: article content is empty");
    }
    if (!input.seo.title.trim()) {
      throw new Error("Cannot publish: SEO title is required");
    }
    if (!input.seo.slug.trim()) {
      throw new Error("Cannot publish: SEO slug is required");
    }

    const canPublish =
      env.ARTICLE_PUBLISHER_MODE === "mcp" ? isMcpConfigured() : isConfigured();

    if (!canPublish) {
      throw new Error("Contentful is not configured");
    }

    const plan = buildPublishExecutionPlan(input.publishMode ?? "draft");

    // Upload inline images and build assetIdsByUrl for rich text embedding
    const assetIdsByUrl: Record<string, string> = {};
    const inlineImages = input.images.filter((img) => img.type !== "hero");
    for (const img of inlineImages) {
      if (!img.url) continue;
      try {
        const assetId = await uploadOneAsset(
          img.url,
          img.alt || "Article image",
        );
        assetIdsByUrl[img.url] = assetId;
      } catch (e) {
        console.warn(
          `[Studio] Failed to upload inline image: ${img.url}`,
          e instanceof Error ? e.message : e,
        );
      }
    }

    // Also upload any Cloudinary images found in the markdown content
    const cloudinaryUrls = [
      ...input.content.matchAll(/https:\/\/res\.cloudinary\.com\/[^\s)]+/g),
    ].map((m) => m[0]);
    for (const url of cloudinaryUrls) {
      if (assetIdsByUrl[url]) continue;
      try {
        const assetId = await uploadOneAsset(url, "Article image");
        assetIdsByUrl[url] = assetId;
      } catch (e) {
        console.warn(
          `[Studio] Failed to upload image: ${url}`,
          e instanceof Error ? e.message : e,
        );
      }
    }

    const richText = await convertMarkdownToRichText(input.content, {
      assetIdsByUrl,
    });

    // Upload hero image — failure is fatal
    let heroAssetId: string | undefined;
    const heroImage = input.images.find((img) => img.type === "hero");
    if (heroImage) {
      heroAssetId = await uploadOneAsset(
        heroImage.url,
        heroImage.alt || "Hero image",
      );
    }

    const readTime = Math.max(
      1,
      Math.ceil(input.content.split(/\s+/).filter(Boolean).length / 200),
    );

    const fields: ContentfulEntryFields = {
      internalName: input.seo.title,
      slug: input.seo.slug,
      title: input.seo.title,
      summary: input.seo.metaDescription,
      content: richText,
      metaDescription: input.seo.metaDescription,
      topics: input.seo.topicId ? [entryLink(input.seo.topicId)] : [],
      estimatedTimeToRead: String(readTime),
      publishedDate: new Date().toISOString().split("T")[0],
      contentSource: "Palan AI",
    };

    // heroImage is required by Contentful — only include if we have an asset
    if (heroAssetId) {
      fields.heroImage = assetLink(heroAssetId);
    }

    const draft = await createContentfulDraft(fields);

    if (plan.shouldPublishEntry) {
      await publishEntry(draft.entryId);
    }

    return {
      entryId: draft.entryId,
      editorUrl: draft.editorUrl || buildContentfulEditorUrl(draft.entryId),
      contentfulStatus: plan.contentfulStatus,
    };
  }
}

export const studioService = new StudioService();
