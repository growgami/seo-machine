import { describe, expect, it } from "bun:test";
import { resolveStudioDraft } from "../draft-resolver";
import {
  ARTICLE_STUDIO_CONTRACT,
  DEFAULT_STUDIO_CLAIM_RESOLUTION,
  STUDIO_CLAIM_RESOLUTIONS,
  STUDIO_CLAIM_RESOLUTION_CONTRACT,
  STUDIO_READINESS_CONTRACT,
  STUDIO_READINESS_SECTIONS,
  STUDIO_SNAPSHOT_CONTRACT,
} from "../types";
import type {
  ArticleStudioSnapshot,
  ClaimResolution,
  ClaimResolutionRecord,
  PublishReadiness,
  StudioClaimResolutionContract,
  StudioClaimSnapshot,
  StudioReadinessBlocker,
  StudioSnapshotContract,
} from "../types";
import {
  evaluateStudioReadiness,
  getUnlockedSections,
  getPublishBlockers,
} from "../readiness";
import type { SnapshotInput } from "../readiness";
import { mergeClaimResolutions } from "../snapshot";

// ---------------------------------------------------------------------------
// Draft resolver pure-function tests
// ---------------------------------------------------------------------------
describe("resolveStudioDraft", () => {
  it("prefers studio draft fields over snapshot defaults", () => {
    const draft = resolveStudioDraft({
      pipelineContent: "base content",
      pipelineTitle: "Original Title",
      studioDraft: { content: "edited content", title: "Edited Title" },
    });
    expect(draft.content).toBe("edited content");
    expect(draft.title).toBe("Edited Title");
  });

  it("falls back to pipeline content when studio draft is empty", () => {
    const draft = resolveStudioDraft({
      pipelineContent: "base content",
      pipelineTitle: "Original Title",
      studioDraft: {},
    });
    expect(draft.content).toBe("base content");
    expect(draft.title).toBe("Original Title");
  });

  it("returns empty strings when both sources are empty", () => {
    const draft = resolveStudioDraft({
      pipelineContent: "",
      pipelineTitle: "",
      studioDraft: {},
    });
    expect(draft.content).toBe("");
    expect(draft.title).toBe("");
  });
});

// ---------------------------------------------------------------------------
// Contract type tests (existing)
// ---------------------------------------------------------------------------
describe("studio snapshot contracts", () => {
  it("defines the backend snapshot shape for hydration and publish readiness", () => {
    const blocker: StudioReadinessBlocker = {
      code: "missing-seo-title",
      section: "publish",
      message: "SEO title is required before publish.",
    };

    const publish: PublishReadiness = {
      isReady: false,
      blockers: [blocker],
      resolvedClaimIds: ["claim-1"],
      pendingClaimIds: ["claim-2"],
      missingRequiredFields: ["seo.title"],
    };

    const snapshot: ArticleStudioSnapshot = {
      workflowId: "wf_123",
      content: {
        draft: "# Draft",
        title: "Stablecoin Guide",
        subtitle: "What changed in 2026",
        metaDescription: "Recovery snapshot contract",
      },
      seo: {
        title: "Stablecoin Guide",
        metaDescription: "Recovery snapshot contract",
        slug: "stablecoin-guide",
        topicId: "topic_123",
        keyTakeaways: ["Takeaway"],
        ctaText: "Read more",
        ctaUrl: "https://example.com",
      },
      images: [
        {
          index: 0,
          type: "hero",
          url: "https://example.com/hero.png",
          alt: "Hero image",
          prompt: "hero prompt",
          afterHeading: "",
          style: "isometric",
          status: "ready",
        },
      ],
      claims: [
        {
          id: "claim-1",
          claim: "USDC is a stablecoin.",
          verdict: "supported",
          source: "https://example.com/source",
          confidence: 0.94,
          resolution: "edited",
          editedText: "USDC is a fiat-backed stablecoin.",
        },
      ],
      readiness: {
        editor: true,
        images: true,
        factcheck: true,
        publish,
      },
    };

    const snapshotContract: StudioSnapshotContract = {
      snapshot,
      readiness: snapshot.readiness,
      claimResolutions: STUDIO_CLAIM_RESOLUTION_CONTRACT.allowed,
    };

    const claimResolutionContract: StudioClaimResolutionContract =
      STUDIO_CLAIM_RESOLUTION_CONTRACT;

    expect(STUDIO_READINESS_CONTRACT.sections).toBe(STUDIO_READINESS_SECTIONS);
    expect(STUDIO_SNAPSHOT_CONTRACT.claimResolutions).toBe(
      STUDIO_CLAIM_RESOLUTIONS,
    );
    expect(STUDIO_CLAIM_RESOLUTION_CONTRACT.allowed).toBe(
      STUDIO_CLAIM_RESOLUTIONS,
    );
    expect(STUDIO_READINESS_CONTRACT).toBe(ARTICLE_STUDIO_CONTRACT.readiness);
    expect(STUDIO_SNAPSHOT_CONTRACT).toBe(ARTICLE_STUDIO_CONTRACT.snapshot);
    expect(STUDIO_CLAIM_RESOLUTION_CONTRACT).toBe(
      ARTICLE_STUDIO_CONTRACT.claimResolution,
    );
    expect(DEFAULT_STUDIO_CLAIM_RESOLUTION).toBe(
      STUDIO_CLAIM_RESOLUTION_CONTRACT.defaultResolution,
    );
    expect(claimResolutionContract.defaultResolution).toBe(
      DEFAULT_STUDIO_CLAIM_RESOLUTION,
    );
    expect(snapshotContract.readiness).toBe(snapshot.readiness);
    expect(snapshotContract.readiness.publish).toBe(publish);
    expect(snapshotContract.readiness.publish.blockers).toContain(blocker);
    expect(snapshotContract.snapshot.images[0]).toMatchObject({
      type: "hero",
      status: "ready",
    });
    expect(snapshotContract.snapshot.claims[0]).toMatchObject({
      resolution: "edited",
    });
  });
});

// ---------------------------------------------------------------------------
// Readiness pure-function tests
// ---------------------------------------------------------------------------
describe("evaluateStudioReadiness", () => {
  const fullInput: SnapshotInput = {
    content: {
      draft: "# Hello World\n\nSome content here.",
      title: "Title",
      subtitle: "",
      metaDescription: "Desc",
    },
    seo: {
      title: "Title",
      metaDescription: "Desc",
      slug: "title",
      topicId: "t1",
      keyTakeaways: [],
      ctaText: "",
      ctaUrl: "",
    },
    images: [
      { index: 0, type: "hero", url: "https://img.com/1.png", alt: "alt" },
    ],
    claims: [],
  };

  it("returns all sections unlocked when content, images, seo are present", () => {
    const result = evaluateStudioReadiness(fullInput);
    expect(result.editor).toBe(true);
    expect(result.images).toBe(true);
    expect(result.factcheck).toBe(true);
    expect(result.publish.isReady).toBe(true);
    expect(result.publish.blockers).toHaveLength(0);
  });

  it("marks editor as locked when draft is empty", () => {
    const input: SnapshotInput = {
      ...fullInput,
      content: { draft: "", title: "", subtitle: "", metaDescription: "" },
    };
    const result = evaluateStudioReadiness(input);
    expect(result.editor).toBe(false);
  });

  it("marks images as locked when no images exist", () => {
    const input: SnapshotInput = { ...fullInput, images: [] };
    const result = evaluateStudioReadiness(input);
    expect(result.images).toBe(false);
  });

  it("blocks publish when SEO title is missing", () => {
    const input: SnapshotInput = {
      ...fullInput,
      seo: { ...fullInput.seo, title: "" },
    };
    const result = evaluateStudioReadiness(input);
    expect(result.publish.isReady).toBe(false);
    expect(
      result.publish.blockers.some((b) => b.code === "missing-seo-title"),
    ).toBe(true);
    expect(result.publish.missingRequiredFields).toContain("seo.title");
  });

  it("blocks publish when SEO slug is missing", () => {
    const input: SnapshotInput = {
      ...fullInput,
      seo: { ...fullInput.seo, slug: "" },
    };
    const result = evaluateStudioReadiness(input);
    expect(result.publish.isReady).toBe(false);
    expect(
      result.publish.blockers.some((b) => b.code === "missing-seo-slug"),
    ).toBe(true);
  });

  it("blocks publish when draft content is empty", () => {
    const input: SnapshotInput = {
      ...fullInput,
      content: { draft: "", title: "T", subtitle: "", metaDescription: "D" },
    };
    const result = evaluateStudioReadiness(input);
    expect(result.publish.isReady).toBe(false);
    expect(
      result.publish.blockers.some((b) => b.code === "missing-content"),
    ).toBe(true);
  });

  it("reports pending claims as blockers", () => {
    const input: SnapshotInput = {
      ...fullInput,
      claims: [
        {
          id: "c1",
          claim: "X",
          verdict: "True",
          source: "s",
          confidence: 0.9,
          resolution: "pending",
        },
        {
          id: "c2",
          claim: "Y",
          verdict: "True",
          source: "s",
          confidence: 0.9,
          resolution: "accepted",
        },
      ],
    };
    const result = evaluateStudioReadiness(input);
    expect(result.publish.pendingClaimIds).toEqual(["c1"]);
    expect(result.publish.resolvedClaimIds).toEqual(["c2"]);
    expect(result.publish.isReady).toBe(false);
    expect(
      result.publish.blockers.some((b) => b.code === "unresolved-claims"),
    ).toBe(true);
  });
});

describe("getUnlockedSections", () => {
  it("returns only sections that are ready", () => {
    const input: SnapshotInput = {
      content: {
        draft: "# Content",
        title: "T",
        subtitle: "",
        metaDescription: "",
      },
      seo: {
        title: "",
        metaDescription: "",
        slug: "",
        topicId: "",
        keyTakeaways: [],
        ctaText: "",
        ctaUrl: "",
      },
      images: [],
      claims: [],
    };
    const sections = getUnlockedSections(input);
    expect(sections).toContain("editor");
    expect(sections).not.toContain("images");
  });
});

describe("getPublishBlockers", () => {
  it("returns empty when everything is valid", () => {
    const input: SnapshotInput = {
      content: {
        draft: "# Content",
        title: "T",
        subtitle: "",
        metaDescription: "D",
      },
      seo: {
        title: "T",
        metaDescription: "D",
        slug: "t",
        topicId: "t1",
        keyTakeaways: [],
        ctaText: "",
        ctaUrl: "",
      },
      images: [{ index: 0, type: "hero", url: "u", alt: "a" }],
      claims: [],
    };
    expect(getPublishBlockers(input)).toHaveLength(0);
  });

  it("returns multiple blockers for multiple issues", () => {
    const input: SnapshotInput = {
      content: { draft: "", title: "", subtitle: "", metaDescription: "" },
      seo: {
        title: "",
        metaDescription: "",
        slug: "",
        topicId: "",
        keyTakeaways: [],
        ctaText: "",
        ctaUrl: "",
      },
      images: [],
      claims: [
        {
          id: "c1",
          claim: "X",
          verdict: "T",
          source: "s",
          confidence: 0.9,
          resolution: "pending",
        },
      ],
    };
    const blockers = getPublishBlockers(input);
    expect(blockers.length).toBeGreaterThanOrEqual(3);
  });
});

// ---------------------------------------------------------------------------
// Claim resolution round-trip tests
// ---------------------------------------------------------------------------
describe("mergeClaimResolutions", () => {
  const baseClaims: StudioClaimSnapshot[] = [
    {
      id: "c1",
      claim: "Stablecoins are pegged to fiat.",
      verdict: "supported",
      source: "https://example.com",
      confidence: 0.95,
      resolution: "pending",
    },
    {
      id: "c2",
      claim: "USDC has no reserves.",
      verdict: "false",
      source: "https://example.com",
      confidence: 0.88,
      resolution: "pending",
    },
    {
      id: "c3",
      claim: "DAI is decentralized.",
      verdict: "disputed",
      source: "https://example.com",
      confidence: 0.72,
      resolution: "pending",
    },
  ];

  it("applies persisted resolutions to matching claims", () => {
    const persisted: ClaimResolutionRecord[] = [
      { claimId: "c1", resolution: "accepted" },
      { claimId: "c2", resolution: "removed" },
    ];

    const merged = mergeClaimResolutions(baseClaims, persisted);

    expect(merged[0].resolution).toBe("accepted");
    expect(merged[1].resolution).toBe("removed");
    expect(merged[2].resolution).toBe("pending");
  });

  it("applies editedText from persisted resolutions", () => {
    const persisted: ClaimResolutionRecord[] = [
      {
        claimId: "c1",
        resolution: "edited",
        editedText: "Corrected claim text.",
      },
    ];

    const merged = mergeClaimResolutions(baseClaims, persisted);

    expect(merged[0].resolution).toBe("edited");
    expect(merged[0].editedText).toBe("Corrected claim text.");
    expect(merged[1].editedText).toBeUndefined();
  });

  it("ignores persisted entries for unknown claim IDs", () => {
    const persisted: ClaimResolutionRecord[] = [
      { claimId: "unknown-id", resolution: "accepted" },
    ];

    const merged = mergeClaimResolutions(baseClaims, persisted);

    expect(merged).toHaveLength(3);
    expect(merged.every((c) => c.resolution === "pending")).toBe(true);
  });

  it("returns claims unchanged when persisted is empty", () => {
    const merged = mergeClaimResolutions(baseClaims, []);
    expect(merged).toEqual(baseClaims);
  });

  it("returns claims unchanged when persisted is null", () => {
    const merged = mergeClaimResolutions(baseClaims, null);
    expect(merged).toEqual(baseClaims);
  });

  it("validates resolution values against canonical enum", () => {
    for (const resolution of STUDIO_CLAIM_RESOLUTIONS) {
      const persisted: ClaimResolutionRecord[] = [
        { claimId: "c1", resolution },
      ];
      const merged = mergeClaimResolutions(baseClaims, persisted);
      expect(merged[0].resolution).toBe(resolution);
      expect(STUDIO_CLAIM_RESOLUTIONS).toContain(merged[0].resolution);
    }
  });
});
