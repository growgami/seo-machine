import { describe, expect, it } from "bun:test";
import {
  getUnlockedSections,
  getPublishSummary,
  getRecommendedActiveSection,
} from "../selectors";

const emptyInput = {
  content: null,
  images: [],
  claims: [],
  seoMetadata: { title: "", metaDescription: "", slug: "", topicId: "" },
  stepStatuses: {} as Record<string, string>,
};

describe("getUnlockedSections", () => {
  it("always includes config", () => {
    const result = getUnlockedSections(emptyInput);
    expect(result).toContain("config");
    expect(result).toHaveLength(1);
  });

  it("unlocks keywords when keyword-research is complete", () => {
    const result = getUnlockedSections({
      ...emptyInput,
      stepStatuses: { "keyword-research": "complete" },
    });
    expect(result).toContain("keywords");
  });

  it("unlocks editor and images when article-assessment is complete", () => {
    const result = getUnlockedSections({
      ...emptyInput,
      stepStatuses: { "article-assessment": "complete" },
    });
    expect(result).toContain("editor");
    expect(result).toContain("images");
  });

  it("unlocks factcheck when fact-checker is complete", () => {
    const result = getUnlockedSections({
      ...emptyInput,
      stepStatuses: { "fact-checker": "complete" },
    });
    expect(result).toContain("factcheck");
  });

  it("unlocks publish when both fact-checker and assessment are complete", () => {
    const result = getUnlockedSections({
      ...emptyInput,
      stepStatuses: {
        "fact-checker": "complete",
        "article-assessment": "complete",
      },
    });
    expect(result).toContain("publish");
  });

  it("does not unlock publish when only fact-checker is complete", () => {
    const result = getUnlockedSections({
      ...emptyInput,
      stepStatuses: { "fact-checker": "complete" },
    });
    expect(result).not.toContain("publish");
  });
});

describe("getPublishSummary", () => {
  it("blocks when content is missing", () => {
    const result = getPublishSummary(emptyInput);
    expect(result.canPublish).toBe(false);
    expect(result.blockers).toContain("Article content is required");
  });

  it("blocks when SEO fields are missing", () => {
    const result = getPublishSummary({
      ...emptyInput,
      content: "test content",
    });
    expect(result.canPublish).toBe(false);
    expect(result.blockers).toContain("SEO title is required");
    expect(result.blockers).toContain("URL slug is required");
    expect(result.blockers).toContain("Meta description is required");
  });

  it("blocks when claims are pending", () => {
    const result = getPublishSummary({
      ...emptyInput,
      content: "test content",
      claims: [
        {
          id: "1",
          claim: "test",
          verdict: "true",
          source: "",
          confidence: 0.9,
          resolution: "pending",
        },
      ],
      seoMetadata: {
        title: "Title",
        metaDescription: "Desc",
        slug: "slug",
        topicId: "t1",
      },
    });
    expect(result.canPublish).toBe(false);
    expect(result.blockers).toContain("Resolve all fact-check claims");
  });

  it("allows publish when all requirements met", () => {
    const result = getPublishSummary({
      ...emptyInput,
      content: "test content",
      claims: [
        {
          id: "1",
          claim: "test",
          verdict: "true",
          source: "",
          confidence: 0.9,
          resolution: "accepted",
        },
      ],
      seoMetadata: {
        title: "Title",
        metaDescription: "Desc",
        slug: "slug",
        topicId: "t1",
      },
    });
    expect(result.canPublish).toBe(true);
    expect(result.blockers).toHaveLength(0);
  });

  it("allows publish with no claims", () => {
    const result = getPublishSummary({
      ...emptyInput,
      content: "test content",
      seoMetadata: {
        title: "Title",
        metaDescription: "Desc",
        slug: "slug",
        topicId: "t1",
      },
    });
    expect(result.canPublish).toBe(true);
  });
});

describe("getRecommendedActiveSection", () => {
  it("auto-navigates from config to editor when available", () => {
    const result = getRecommendedActiveSection("config", [
      "config",
      "keywords",
      "comparison",
      "editor",
    ]);
    expect(result).toBe("editor");
  });

  it("auto-navigates from config to comparison when editor not available", () => {
    const result = getRecommendedActiveSection("config", [
      "config",
      "keywords",
      "comparison",
    ]);
    expect(result).toBe("comparison");
  });

  it("stays on current section if not config", () => {
    const result = getRecommendedActiveSection("keywords", [
      "config",
      "keywords",
      "comparison",
      "editor",
    ]);
    expect(result).toBe("keywords");
  });

  it("stays on config when nothing else is unlocked", () => {
    const result = getRecommendedActiveSection("config", ["config"]);
    expect(result).toBe("config");
  });
});
