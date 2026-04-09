export type ArticleType =
  | "deep-dive"
  | "how-to"
  | "listicle"
  | "comparison"
  | "news-analysis"
  | "explainer";
export type TargetLength = "short" | "medium" | "long" | "comprehensive";
export type Tone =
  | "educational"
  | "conversational"
  | "technical"
  | "journalistic"
  | "thought-leadership";
export type ImageType = "hero" | "inline" | "chart";
export type ImageStatus = "ready" | "generating" | "error";
export type PublishStatus = "idle" | "publishing" | "published" | "error";
export type StudioSection =
  | "config"
  | "keywords"
  | "comparison"
  | "editor"
  | "images"
  | "factcheck"
  | "publish";

export interface ArticleConfig {
  topic: string;
  articleType: ArticleType;
  targetLength: TargetLength;
  tone: Tone;
  targetAudience?: string;
  brandVoice?: string;
  writingModels: string[];
}

export interface StudioImage {
  index: number;
  type: ImageType;
  url: string;
  alt: string;
  prompt: string;
  afterHeading: string;
  style: string;
  status: ImageStatus;
}

export interface SEOMetadata {
  title: string;
  metaDescription: string;
  slug: string;
  topicId: string;
  keyTakeaways: string[];
  ctaText: string;
  ctaUrl: string;
}

export const STUDIO_CLAIM_RESOLUTIONS = [
  "pending",
  "accepted",
  "edited",
  "removed",
] as const;

export type ClaimResolution = (typeof STUDIO_CLAIM_RESOLUTIONS)[number];

export interface FactCheckClaim {
  id: string;
  claim: string;
  verdict: string;
  source: string;
  confidence: number;
  resolution: ClaimResolution;
  editedText?: string;
}

export interface StudioContentSnapshot {
  draft: string;
  title: string;
  subtitle: string;
  metaDescription: string;
}

export interface StudioSnapshotReadiness {
  editor: boolean;
  images: boolean;
  factcheck: boolean;
  publish: PublishReadiness;
}

export interface StudioSnapshotContract {
  snapshot: ArticleStudioSnapshot;
  readiness: StudioSnapshotReadiness;
  claimResolutions: readonly ClaimResolution[];
}

export interface StudioReadinessContract {
  sections: readonly StudioReadinessSection[];
  publish: PublishReadiness;
}

export interface StudioClaimResolutionContract {
  allowed: readonly ClaimResolution[];
  defaultResolution: ClaimResolution;
}

export const DEFAULT_STUDIO_CLAIM_RESOLUTION: ClaimResolution = "pending";

export const STUDIO_READINESS_SECTIONS = [
  "editor",
  "images",
  "factcheck",
  "publish",
] as const;

export type StudioReadinessSection = (typeof STUDIO_READINESS_SECTIONS)[number];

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

export interface StudioReadinessBlocker {
  code: string;
  section: StudioReadinessSection;
  message: string;
}

export interface PublishReadiness {
  isReady: boolean;
  blockers: StudioReadinessBlocker[];
  resolvedClaimIds: string[];
  pendingClaimIds: string[];
  missingRequiredFields: string[];
}

export interface ArticleStudioSnapshot {
  workflowId: string;
  content: StudioContentSnapshot;
  seo: SEOMetadata;
  images: StudioImage[];
  claims: FactCheckClaim[];
  readiness: StudioSnapshotReadiness;
}

export const WORD_COUNT_TARGETS: Record<
  TargetLength,
  { min: number; max: number }
> = {
  short: { min: 600, max: 1000 },
  medium: { min: 1200, max: 2000 },
  long: { min: 2500, max: 3500 },
  comprehensive: { min: 4000, max: 6000 },
};

export const ARTICLE_TYPE_LABELS: Record<ArticleType, string> = {
  "deep-dive": "Deep Dive",
  "how-to": "How-To Guide",
  listicle: "Listicle",
  comparison: "Comparison",
  "news-analysis": "News Analysis",
  explainer: "Explainer",
};

export const TONE_LABELS: Record<Tone, string> = {
  educational: "Educational",
  conversational: "Conversational",
  technical: "Technical",
  journalistic: "Journalistic",
  "thought-leadership": "Thought Leadership",
};

export const LENGTH_LABELS: Record<TargetLength, string> = {
  short: "Short (~800 words)",
  medium: "Medium (~1,500 words)",
  long: "Long (~3,000 words)",
  comprehensive: "Comprehensive (~5,000 words)",
};
