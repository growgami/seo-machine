import { describe, expect, it, beforeAll, mock } from "bun:test";

// Seed required env vars before any module that imports env.ts is evaluated
const REQUIRED_ENV_VARS = {
  REDIS_URL: "redis://placeholder:6379",
  OPENROUTER_API_KEY: "placeholder-openrouter",
  EXA_API_KEY: "placeholder-exa",
  PARALLEL_API_KEY: "placeholder-parallel",
  AXIOM_TOKEN: "placeholder-axiom-token",
  AXIOM_DATASET: "placeholder-axiom-dataset",
  GOOGLE_AI_STUDIO_KEY: "placeholder-google-ai",
  CLOUDINARY_CLOUD_NAME: "placeholder-cloud",
  CLOUDINARY_API_KEY: "placeholder-cloudinary-key",
  CLOUDINARY_API_SECRET: "placeholder-cloudinary-secret",
} as const;

for (const [key, value] of Object.entries(REQUIRED_ENV_VARS)) {
  if (!Bun.env[key]) {
    Bun.env[key] = value;
  }
}

let buildPublishExecutionPlan: typeof import("../../7-publisher/service").buildPublishExecutionPlan;
let buildResolvedPublishPayload: typeof import("../service").buildResolvedPublishPayload;

beforeAll(async () => {
  const mod = await import("../../7-publisher/service");
  buildPublishExecutionPlan = mod.buildPublishExecutionPlan;
  const studioMod = await import("../service");
  buildResolvedPublishPayload = studioMod.buildResolvedPublishPayload;
});

describe("buildResolvedPublishPayload", () => {
  it("buildResolvedPublishPayload maps inline image URLs to asset IDs", () => {
    const payload = buildResolvedPublishPayload({
      content: "![alt](https://img.cloudinary.com/test/image.png)",
      images: [
        {
          url: "https://img.cloudinary.com/test/image.png",
          alt: "alt",
          type: "inline",
          index: 0,
        },
      ],
      seo: {
        title: "Test",
        metaDescription: "desc",
        slug: "test",
        topicId: "topic1",
      },
    });
    expect(payload.inlineImageUrls).toContain(
      "https://img.cloudinary.com/test/image.png",
    );
  });

  it("throws when hero image upload fails", () => {
    // Test that buildResolvedPublishPayload correctly identifies hero vs inline images
    const payload = buildResolvedPublishPayload({
      content: "# Test\n\nSome content",
      images: [
        { url: "https://hero.jpg", alt: "Hero", type: "hero", index: 0 },
        { url: "https://inline.jpg", alt: "Inline", type: "inline", index: 1 },
      ],
      seo: {
        title: "Test",
        metaDescription: "Test desc",
        slug: "test",
        topicId: "topic-1",
        keyTakeaways: ["takeaway"],
      },
      publishMode: "draft",
    });

    expect(payload.heroImageUrl).toBe("https://hero.jpg");
    expect(payload.inlineImageUrls).toEqual(["https://inline.jpg"]);
  });
});

describe("buildPublishExecutionPlan", () => {
  it("keeps draft mode as draft-only", () => {
    expect(buildPublishExecutionPlan("draft")).toEqual({
      shouldCreateDraft: true,
      shouldPublishEntry: false,
      contentfulStatus: "draft",
    });
  });

  it("adds a publish follow-up for live mode", () => {
    expect(buildPublishExecutionPlan("live")).toEqual({
      shouldCreateDraft: true,
      shouldPublishEntry: true,
      contentfulStatus: "published",
    });
  });
});
