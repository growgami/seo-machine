import type {
  StudioContentSnapshot,
  StudioSeoMetadata,
  StudioImageRecord,
  StudioClaimSnapshot,
  StudioSnapshotReadiness,
  StudioReadinessBlocker,
  PublishReadiness,
  STUDIO_READINESS_SECTIONS,
} from "./types";

export interface SnapshotInput {
  content: StudioContentSnapshot;
  seo: StudioSeoMetadata;
  images: StudioImageRecord[];
  claims: StudioClaimSnapshot[];
}

function hasContent(input: SnapshotInput): boolean {
  return input.content.draft.trim().length > 0;
}

function hasImages(input: SnapshotInput): boolean {
  return input.images.length > 0;
}

function hasFactcheck(input: SnapshotInput): boolean {
  // Factcheck section is "ready" (viewable) as long as the editor has content.
  // Claims may be empty if fact-checker hasn't run yet — that's fine.
  return hasContent(input);
}

export function getPublishBlockers(
  input: SnapshotInput,
): StudioReadinessBlocker[] {
  const blockers: StudioReadinessBlocker[] = [];

  if (!input.content.draft.trim()) {
    blockers.push({
      code: "missing-content",
      section: "publish",
      message: "Article content is required before publish.",
    });
  }

  if (!input.seo.title.trim()) {
    blockers.push({
      code: "missing-seo-title",
      section: "publish",
      message: "SEO title is required before publish.",
    });
  }

  if (!input.seo.slug.trim()) {
    blockers.push({
      code: "missing-seo-slug",
      section: "publish",
      message: "SEO slug is required before publish.",
    });
  }

  if (!input.seo.metaDescription.trim()) {
    blockers.push({
      code: "missing-seo-meta-description",
      section: "publish",
      message: "Meta description is required before publish.",
    });
  }

  const pending = input.claims.filter((c) => c.resolution === "pending");
  if (pending.length > 0) {
    blockers.push({
      code: "unresolved-claims",
      section: "factcheck",
      message: `${pending.length} claim(s) still pending resolution.`,
    });
  }

  return blockers;
}

function buildPublishReadiness(input: SnapshotInput): PublishReadiness {
  const blockers = getPublishBlockers(input);

  const resolvedClaimIds = input.claims
    .filter((c) => c.resolution !== "pending")
    .map((c) => c.id);
  const pendingClaimIds = input.claims
    .filter((c) => c.resolution === "pending")
    .map((c) => c.id);

  const missingRequiredFields: string[] = [];
  if (!input.content.draft.trim()) missingRequiredFields.push("content.draft");
  if (!input.seo.title.trim()) missingRequiredFields.push("seo.title");
  if (!input.seo.slug.trim()) missingRequiredFields.push("seo.slug");
  if (!input.seo.metaDescription.trim())
    missingRequiredFields.push("seo.metaDescription");

  return {
    isReady: blockers.length === 0,
    blockers,
    resolvedClaimIds,
    pendingClaimIds,
    missingRequiredFields,
  };
}

export function getUnlockedSections(
  input: SnapshotInput,
): (typeof STUDIO_READINESS_SECTIONS)[number][] {
  const sections: (typeof STUDIO_READINESS_SECTIONS)[number][] = [];
  if (hasContent(input)) sections.push("editor");
  if (hasImages(input)) sections.push("images");
  if (hasFactcheck(input)) sections.push("factcheck");
  const publish = buildPublishReadiness(input);
  if (publish.isReady) sections.push("publish");
  return sections;
}

export function evaluateStudioReadiness(
  input: SnapshotInput,
): StudioSnapshotReadiness {
  return {
    editor: hasContent(input),
    images: hasImages(input),
    factcheck: hasFactcheck(input),
    publish: buildPublishReadiness(input),
  };
}
