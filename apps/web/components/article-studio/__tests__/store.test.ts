import { describe, expect, it, beforeEach } from "bun:test";
import { useStudioStore } from "@/stores/studio-store";

describe("applySnapshot", () => {
  beforeEach(() => {
    useStudioStore.getState().reset();
  });

  it("initial mode populates empty store fields from snapshot", () => {
    const snapshot = {
      content: { draft: "Hello world", title: "Test Title" },
      seo: {
        title: "SEO Title",
        metaDescription: "desc",
        slug: "test",
        topicId: "t1",
        keyTakeaways: [],
        ctaText: "",
        ctaUrl: "",
      },
      images: [
        {
          url: "https://img.jpg",
          alt: "Alt",
          prompt: "",
          afterHeading: "",
          type: "inline",
          style: "",
          index: 0,
        },
      ],
      claims: [
        {
          id: "1",
          claim: "test",
          verdict: "true",
          source: "src",
          confidence: 0.9,
          resolution: "pending" as const,
        },
      ],
      readiness: {
        editor: true,
        images: true,
        factcheck: true,
        publish: false,
        publishBlockers: ["Resolve claims"],
      },
    };

    useStudioStore.getState().applySnapshot(snapshot as any, "initial");

    const state = useStudioStore.getState();
    expect(state.editedContent).toBe("Hello world");
    expect(state.articleTitle).toBe("Test Title");
    expect(state.seoMetadata.title).toBe("SEO Title");
    expect(state.images).toHaveLength(1);
    expect(state.claims).toHaveLength(1);
  });

  it("initial mode does NOT overwrite populated fields", () => {
    useStudioStore.getState().setOriginalContent("Existing content");
    useStudioStore.getState().setArticleTitle("Existing title");

    const snapshot = {
      content: { draft: "New content", title: "New title" },
      seo: null,
      images: [],
      claims: [],
      readiness: {
        editor: true,
        images: false,
        factcheck: false,
        publish: false,
        publishBlockers: [],
      },
    };

    useStudioStore.getState().applySnapshot(snapshot as any, "initial");

    const state = useStudioStore.getState();
    expect(state.editedContent).toBe("Existing content");
    expect(state.articleTitle).toBe("Existing title");
  });

  it("merge mode respects dirty fields", () => {
    useStudioStore.getState().setEditedContent("Dirty content");
    useStudioStore.getState().markFieldDirty("content");

    const snapshot = {
      content: { draft: "Server content", title: "Server title" },
      seo: {
        title: "SEO",
        metaDescription: "",
        slug: "",
        topicId: "",
        keyTakeaways: [],
        ctaText: "",
        ctaUrl: "",
      },
      images: [],
      claims: [],
      readiness: {
        editor: true,
        images: false,
        factcheck: false,
        publish: false,
        publishBlockers: [],
      },
    };

    useStudioStore.getState().applySnapshot(snapshot as any, "merge");

    const state = useStudioStore.getState();
    // Content should NOT be overwritten because it's dirty
    expect(state.editedContent).toBe("Dirty content");
    // SEO should be overwritten because it's not dirty
    expect(state.seoMetadata.title).toBe("SEO");
  });

  it("merge mode overwrites non-dirty fields", () => {
    const snapshot = {
      content: { draft: "Server content", title: "Server title" },
      seo: null,
      images: [],
      claims: [],
      readiness: {
        editor: true,
        images: false,
        factcheck: false,
        publish: false,
        publishBlockers: [],
      },
    };

    useStudioStore.getState().applySnapshot(snapshot as any, "merge");

    const state = useStudioStore.getState();
    expect(state.editedContent).toBe("Server content");
    expect(state.articleTitle).toBe("Server title");
  });
});
