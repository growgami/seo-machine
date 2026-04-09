import type { StudioSection, FactCheckClaim } from "@/types/studio";

interface SelectorInput {
  content: string | null;
  images: { url: string }[];
  claims: FactCheckClaim[];
  seoMetadata: {
    title: string;
    metaDescription: string;
    slug: string;
    topicId: string;
  };
  stepStatuses: Record<string, string>;
}

export function getUnlockedSections(input: SelectorInput): StudioSection[] {
  const sections: StudioSection[] = ["config"];
  const { stepStatuses } = input;

  if (stepStatuses["keyword-research"] === "complete")
    sections.push("keywords");
  if (stepStatuses["article-writer"] === "complete")
    sections.push("comparison");
  if (stepStatuses["article-assessment"] === "complete") {
    sections.push("editor", "images");
  }
  if (stepStatuses["fact-checker"] === "complete") sections.push("factcheck");

  const publishReady =
    stepStatuses["publisher"] === "complete" ||
    (stepStatuses["fact-checker"] === "complete" &&
      stepStatuses["article-assessment"] === "complete");
  if (publishReady) sections.push("publish");

  return sections;
}

export interface PublishSummary {
  canPublish: boolean;
  blockers: string[];
}

export function getPublishSummary(input: SelectorInput): PublishSummary {
  const blockers: string[] = [];

  if (!input.content) blockers.push("Article content is required");
  if (!input.seoMetadata.title) blockers.push("SEO title is required");
  if (!input.seoMetadata.slug) blockers.push("URL slug is required");
  if (!input.seoMetadata.metaDescription)
    blockers.push("Meta description is required");

  const pendingClaims = input.claims.filter((c) => c.resolution === "pending");
  if (pendingClaims.length > 0) blockers.push("Resolve all fact-check claims");

  return {
    canPublish: blockers.length === 0,
    blockers,
  };
}

export function getRecommendedActiveSection(
  currentSection: StudioSection,
  unlockedSections: StudioSection[],
): StudioSection {
  if (currentSection !== "config") return currentSection;

  const priority: StudioSection[] = ["editor", "comparison", "keywords"];
  for (const section of priority) {
    if (unlockedSections.includes(section)) return section;
  }
  return currentSection;
}
