import { ArticleRepository } from "../db";
import type { FactCheckerPayload } from "../6-fact-checker/model";
import type {
  ArticleStudioSnapshot,
  StudioContentSnapshot,
  StudioSeoMetadata,
  StudioImageRecord,
  StudioClaimSnapshot,
  ClaimResolution,
  ClaimResolutionRecord,
} from "./types";
import { evaluateStudioReadiness } from "./readiness";
import { resolveStudioDraft } from "./draft-resolver";
import type { StudioService } from "./service";

const EMPTY_CONTENT: StudioContentSnapshot = {
  draft: "",
  title: "",
  subtitle: "",
  metaDescription: "",
};

const EMPTY_SEO: StudioSeoMetadata = {
  title: "",
  metaDescription: "",
  slug: "",
  topicId: "",
  keyTakeaways: [],
  ctaText: "",
  ctaUrl: "",
};

interface PipelineStepData {
  data?: {
    articleContent?: string;
    article?: string;
    title?: string;
  };
}

/**
 * Build a studio snapshot by reading Redis-backed studio state
 * and falling back to pipeline-derived defaults when studio drafts are missing.
 */
export async function buildStudioSnapshot(
  workflowId: string,
  studio: StudioService,
): Promise<ArticleStudioSnapshot> {
  // Read all sources in parallel — studio drafts + pipeline fallbacks
  const [
    studioContent,
    studioSeo,
    studioImages,
    studioClaimResolutions,
    pipelineArticle,
    pipelineFactCheck,
    metadata,
  ] = await Promise.all([
    studio.getContent(workflowId),
    studio.getSeoMetadata(workflowId),
    studio.getImages(workflowId),
    studio.getClaimResolutions(workflowId),
    ArticleRepository.getStepData<PipelineStepData>(workflowId, 6)
      .then((data) =>
        data
          ? data
          : ArticleRepository.getStepData<PipelineStepData>(workflowId, 4),
      )
      .catch(() => null),
    ArticleRepository.getStepData<{ data: FactCheckerPayload }>(
      workflowId,
      6,
    ).catch(() => null),
    ArticleRepository.getMetadata(workflowId).catch(() => null),
  ]);

  // --- Content: studio draft > pipeline article > empty ---
  // Step 6 (fact-checker) stores content as `data.articleContent`
  // Step 4 (writer) stores content as `data.article`
  const pipelineContent =
    pipelineArticle?.data?.articleContent ??
    pipelineArticle?.data?.article ??
    "";
  const pipelineTitle = pipelineArticle?.data?.title ?? metadata?.title ?? "";
  const resolved = resolveStudioDraft({
    pipelineContent,
    pipelineTitle,
    pipelineSubtitle: "",
    pipelineMetaDescription: "",
    studioDraft: studioContent
      ? {
          content: studioContent.content,
          title: studioContent.title,
          subtitle: studioContent.subtitle,
          metaDescription: studioContent.metaDescription,
        }
      : {},
  });
  const content: StudioContentSnapshot = {
    draft: resolved.content,
    title: resolved.title,
    subtitle: resolved.subtitle,
    metaDescription: resolved.metaDescription,
  };

  // --- SEO: studio seo > derive from metadata > empty ---
  const seo: StudioSeoMetadata = studioSeo
    ? {
        title: studioSeo.title ?? "",
        metaDescription: studioSeo.metaDescription ?? "",
        slug: studioSeo.slug ?? "",
        topicId: studioSeo.topicId ?? "",
        keyTakeaways: studioSeo.keyTakeaways ?? [],
        ctaText: studioSeo.ctaText ?? "",
        ctaUrl: studioSeo.ctaUrl ?? "",
      }
    : metadata
      ? {
          title: metadata.title ?? "",
          metaDescription: metadata.description ?? "",
          slug: slugify(metadata.title ?? ""),
          topicId: "",
          keyTakeaways: [],
          ctaText: "",
          ctaUrl: "",
        }
      : EMPTY_SEO;

  // --- Images: studio images > empty ---
  const images: StudioImageRecord[] = studioImages ?? [];

  // --- Claims: derive from pipeline fact-checker data, merge persisted resolutions ---
  const rawClaims: StudioClaimSnapshot[] = deriveClaims(pipelineFactCheck);
  const claims = mergeClaimResolutions(rawClaims, studioClaimResolutions);

  // --- Readiness: pure derivation ---
  const readiness = evaluateStudioReadiness({ content, seo, images, claims });

  return {
    workflowId,
    content,
    seo,
    images,
    claims,
    readiness,
  };
}

function deriveClaims(
  factCheckData: { data: FactCheckerPayload } | null,
): StudioClaimSnapshot[] {
  const payload = factCheckData?.data;
  if (!payload?.facts) return [];

  return payload.facts.map((f) => ({
    id: f.fact.id,
    claim: f.fact.statement,
    verdict: f.status,
    source: f.sources?.[0]?.url ?? "",
    confidence: f.confidence,
    resolution: "pending" as ClaimResolution,
  }));
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Merge persisted claim resolutions into pipeline-derived claims.
 * Pure function — exported for testing.
 */
export function mergeClaimResolutions(
  claims: StudioClaimSnapshot[],
  persisted: ClaimResolutionRecord[] | null,
): StudioClaimSnapshot[] {
  if (!persisted || persisted.length === 0) return claims;

  const map = new Map<string, ClaimResolutionRecord>();
  for (const r of persisted) map.set(r.claimId, r);

  return claims.map((c) => {
    const saved = map.get(c.id);
    if (!saved) return c;
    return {
      ...c,
      resolution: saved.resolution,
      ...(saved.editedText !== undefined
        ? { editedText: saved.editedText }
        : {}),
    };
  });
}
