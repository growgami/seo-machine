import { randomUUID } from "node:crypto";

import { sql } from "../../../lib/db";

export interface PersistedPublishRecord {
  workflowId: string;
  pipelineId?: string;
  contentfulEntryId?: string;
  contentfulEditorUrl?: string;
  contentfulStatus: "draft" | "published" | "error";
  googleDocsId?: string;
  googleDocsUrl?: string;
  heroAssetId?: string;
  inlineAssetIds?: string[];
  assetManifest?: unknown;
  utmLink?: string;
  sourceKeyword?: string;
  finalReviewApprovedAt?: string;
  slug: string;
  title: string;
  userId?: string;
}

export const PublishedArticleRepository = {
  async save(record: PersistedPublishRecord): Promise<void> {
    if (!sql) return;
    if (!record.userId) {
      console.warn(
        `[PublishedArticleRepository] Skipping save for workflow ${record.workflowId} — no userId provided`,
      );
      return;
    }

    const existing = await sql`
      select id from published_article
      where workflow_id = ${record.workflowId}
      limit 1
    `;

    const payload = {
      pipelineId: record.pipelineId ?? null,
      contentfulEntryId: record.contentfulEntryId ?? null,
      contentfulEditorUrl: record.contentfulEditorUrl ?? null,
      contentfulStatus: record.contentfulStatus,
      googleDocsId: record.googleDocsId ?? null,
      googleDocsUrl: record.googleDocsUrl ?? null,
      heroAssetId: record.heroAssetId ?? null,
      inlineAssetIds: JSON.stringify(record.inlineAssetIds ?? []),
      assetManifest: JSON.stringify(record.assetManifest ?? {}),
      utmLink: record.utmLink ?? null,
      sourceKeyword: record.sourceKeyword ?? null,
      finalReviewApprovedAt: record.finalReviewApprovedAt ?? null,
      slug: record.slug,
      title: record.title,
      userId: record.userId,
    };

    if (existing.length > 0) {
      await sql`
        update published_article
        set
          pipeline_id = ${payload.pipelineId},
          contentful_entry_id = ${payload.contentfulEntryId},
          contentful_editor_url = ${payload.contentfulEditorUrl},
          contentful_status = ${payload.contentfulStatus},
          google_docs_id = ${payload.googleDocsId},
          google_docs_url = ${payload.googleDocsUrl},
          hero_asset_id = ${payload.heroAssetId},
          inline_asset_ids = ${payload.inlineAssetIds}::jsonb,
          asset_manifest = ${payload.assetManifest}::jsonb,
          utm_link = ${payload.utmLink},
          source_keyword = ${payload.sourceKeyword},
          final_review_approved_at = ${payload.finalReviewApprovedAt}::timestamp,
          slug = ${payload.slug},
          title = ${payload.title},
          updated_at = now()
        where workflow_id = ${record.workflowId}
      `;
      return;
    }

    await sql`
      insert into published_article (
        id,
        workflow_id,
        pipeline_id,
        contentful_entry_id,
        contentful_editor_url,
        contentful_status,
        google_docs_id,
        google_docs_url,
        hero_asset_id,
        inline_asset_ids,
        asset_manifest,
        utm_link,
        source_keyword,
        final_review_approved_at,
        slug,
        title,
        user_id,
        created_at,
        updated_at
      ) values (
        ${randomUUID()},
        ${record.workflowId},
        ${payload.pipelineId},
        ${payload.contentfulEntryId},
        ${payload.contentfulEditorUrl},
        ${payload.contentfulStatus},
        ${payload.googleDocsId},
        ${payload.googleDocsUrl},
        ${payload.heroAssetId},
        ${payload.inlineAssetIds}::jsonb,
        ${payload.assetManifest}::jsonb,
        ${payload.utmLink},
        ${payload.sourceKeyword},
        ${payload.finalReviewApprovedAt}::timestamp,
        ${payload.slug},
        ${payload.title},
        ${payload.userId},
        now(),
        now()
      )
    `;
  },
};
