export interface ArticleConfig {
  articleType:
    | "deep-dive"
    | "how-to"
    | "listicle"
    | "comparison"
    | "news-analysis"
    | "explainer";
  targetLength: "short" | "medium" | "long" | "comprehensive";
  tone:
    | "educational"
    | "conversational"
    | "technical"
    | "journalistic"
    | "thought-leadership";
  targetAudience?: string;
}

export interface SaveContentInput {
  workflowId: string;
  content: string;
  title?: string;
  subtitle?: string;
  metaDescription?: string;
}

export interface RerollImageInput {
  workflowId: string;
  imageIndex: number;
  prompt?: string;
  style?: string;
}

export const STUDIO_IMAGE_TYPES = ["hero", "inline", "chart"] as const;

export type StudioImageType = (typeof STUDIO_IMAGE_TYPES)[number];

export const STUDIO_IMAGE_STATUSES = ["ready", "generating", "error"] as const;

export type StudioImageStatus = (typeof STUDIO_IMAGE_STATUSES)[number];

export interface StudioImageRecord {
  index: number;
  type: StudioImageType | (string & {});
  url: string;
  alt: string;
  prompt?: string;
  afterHeading?: string;
  style?: string;
  status?: StudioImageStatus | (string & {});
}

export interface PublishInput {
  workflowId: string;
  content: string;
  seo: {
    title: string;
    metaDescription: string;
    slug: string;
    topicId: string;
    keyTakeaways?: string[];
    ctaText?: string;
    ctaUrl?: string;
  };
  images: Array<{
    url: string;
    alt: string;
    afterHeading: string;
    type: "hero" | "inline" | "chart";
  }>;
  publishMode: "draft" | "live";
}

export const STUDIO_CLAIM_RESOLUTIONS = [
  "pending",
  "accepted",
  "edited",
  "removed",
] as const;

export type ClaimResolution = (typeof STUDIO_CLAIM_RESOLUTIONS)[number];

export const STUDIO_READINESS_SECTIONS = [
  "editor",
  "images",
  "factcheck",
  "publish",
] as const;

export interface StudioReadinessBlocker {
  code: string;
  section: (typeof STUDIO_READINESS_SECTIONS)[number];
  message: string;
}

export interface PublishReadiness {
  isReady: boolean;
  blockers: StudioReadinessBlocker[];
  resolvedClaimIds: string[];
  pendingClaimIds: string[];
  missingRequiredFields: string[];
}

export interface StudioSeoMetadata {
  title: string;
  metaDescription: string;
  slug: string;
  topicId: string;
  keyTakeaways: string[];
  ctaText: string;
  ctaUrl: string;
}

export interface StudioContentSnapshot {
  draft: string;
  title: string;
  subtitle: string;
  metaDescription: string;
}

export interface StudioClaimSnapshot {
  id: string;
  claim: string;
  verdict: string;
  source: string;
  confidence: number;
  resolution: ClaimResolution;
  editedText?: string;
}

export interface StudioSnapshotReadiness {
  editor: boolean;
  images: boolean;
  factcheck: boolean;
  publish: PublishReadiness;
}

export interface ArticleStudioSnapshot {
  workflowId: string;
  content: StudioContentSnapshot;
  seo: StudioSeoMetadata;
  images: StudioImageRecord[];
  claims: StudioClaimSnapshot[];
  readiness: StudioSnapshotReadiness;
}

export interface StudioSnapshotContract {
  snapshot: ArticleStudioSnapshot;
  readiness: StudioSnapshotReadiness;
  claimResolutions: readonly ClaimResolution[];
}

export interface StudioReadinessContract {
  sections: readonly (typeof STUDIO_READINESS_SECTIONS)[number][];
  publish: PublishReadiness;
}

export interface ClaimResolutionRecord {
  claimId: string;
  resolution: ClaimResolution;
  editedText?: string;
}

export interface StudioClaimResolutionContract {
  allowed: readonly ClaimResolution[];
  defaultResolution: ClaimResolution;
}

export const DEFAULT_STUDIO_CLAIM_RESOLUTION: ClaimResolution = "pending";

export interface ArticleStudioContract {
  snapshot: StudioSnapshotContract;
  readiness: StudioReadinessContract;
  claimResolution: StudioClaimResolutionContract;
}

export const ARTICLE_STUDIO_CONTRACT = {
  snapshot: {
    claimResolutions: STUDIO_CLAIM_RESOLUTIONS,
  },
  readiness: {
    sections: STUDIO_READINESS_SECTIONS,
  },
  claimResolution: {
    allowed: STUDIO_CLAIM_RESOLUTIONS,
    defaultResolution: DEFAULT_STUDIO_CLAIM_RESOLUTION,
  },
} satisfies {
  snapshot: Pick<StudioSnapshotContract, "claimResolutions">;
  readiness: Pick<StudioReadinessContract, "sections">;
  claimResolution: StudioClaimResolutionContract;
};

export const STUDIO_CLAIM_RESOLUTION_CONTRACT: StudioClaimResolutionContract =
  ARTICLE_STUDIO_CONTRACT.claimResolution;

export const STUDIO_READINESS_CONTRACT = ARTICLE_STUDIO_CONTRACT.readiness;

export const STUDIO_SNAPSHOT_CONTRACT = ARTICLE_STUDIO_CONTRACT.snapshot;

export const WORD_COUNT_TARGETS = {
  short: { min: 600, max: 1000 },
  medium: { min: 1200, max: 2000 },
  long: { min: 2500, max: 3500 },
  comprehensive: { min: 4000, max: 6000 },
} as const;
