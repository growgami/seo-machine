import { create } from "zustand";
import type {
  ArticleConfig,
  ArticleStudioSnapshot,
  FactCheckClaim,
  ImageStatus,
  ImageType,
  PublishStatus,
  SEOMetadata,
  StudioImage,
  StudioSection,
} from "@/types/studio";

type DirtyField = "content" | "images" | "seo" | "claims";

interface StudioState {
  activeSection: StudioSection;
  unlockedSections: Set<StudioSection>;
  config: ArticleConfig;
  articleTitle: string;
  editedContent: string | null;
  originalContent: string | null;
  hasUnsavedChanges: boolean;
  images: StudioImage[];
  rerollingIndices: Set<number>;
  claims: FactCheckClaim[];
  claimsDirty: boolean;
  seoMetadata: SEOMetadata;
  publishStatus: PublishStatus;
  contentfulUrl: string | null;
  siteUrl: string | null;
  dirtyFields: Set<DirtyField>;
}

interface StudioActions {
  setActiveSection: (section: StudioSection) => void;
  unlockSection: (section: StudioSection) => void;
  unlockSections: (sections: StudioSection[]) => void;
  setConfig: (config: Partial<ArticleConfig>) => void;
  setArticleTitle: (title: string) => void;
  setEditedContent: (content: string) => void;
  setOriginalContent: (content: string) => void;
  revertContent: () => void;
  setImages: (images: StudioImage[]) => void;
  updateImage: (index: number, updates: Partial<StudioImage>) => void;
  removeImage: (index: number) => void;
  setRerolling: (index: number, rerolling: boolean) => void;
  setClaims: (claims: FactCheckClaim[]) => void;
  resolveClaim: (
    id: string,
    resolution: FactCheckClaim["resolution"],
    editedText?: string,
  ) => void;
  markClaimsClean: () => void;
  setSeoMetadata: (meta: Partial<SEOMetadata>) => void;
  setPublishStatus: (status: PublishStatus) => void;
  setContentfulUrl: (url: string) => void;
  setSiteUrl: (url: string) => void;
  markFieldDirty: (field: DirtyField) => void;
  applySnapshot: (
    snapshot: ArticleStudioSnapshot,
    mode: "initial" | "merge",
  ) => void;
  reset: () => void;
}

const DEFAULT_CONFIG: ArticleConfig = {
  topic: "",
  articleType: "deep-dive",
  targetLength: "medium",
  tone: "educational",
  brandVoice: "",
  writingModels: [],
};

const DEFAULT_SEO: SEOMetadata = {
  title: "",
  metaDescription: "",
  slug: "",
  topicId: "",
  keyTakeaways: [],
  ctaText: "",
  ctaUrl: "",
};

export const useStudioStore = create<StudioState & StudioActions>((set) => ({
  activeSection: "config",
  unlockedSections: new Set<StudioSection>(["config"]),
  config: { ...DEFAULT_CONFIG },
  articleTitle: "",
  editedContent: null,
  originalContent: null,
  hasUnsavedChanges: false,
  images: [],
  rerollingIndices: new Set<number>(),
  claims: [],
  claimsDirty: false,
  seoMetadata: { ...DEFAULT_SEO },
  publishStatus: "idle",
  contentfulUrl: null,
  siteUrl: null,
  dirtyFields: new Set<DirtyField>(),

  setActiveSection: (section) => set({ activeSection: section }),

  unlockSection: (section) =>
    set((s) => ({
      unlockedSections: new Set([...s.unlockedSections, section]),
    })),

  unlockSections: (sections) =>
    set((s) => ({
      unlockedSections: new Set([...s.unlockedSections, ...sections]),
    })),

  setConfig: (config) => set((s) => ({ config: { ...s.config, ...config } })),

  setArticleTitle: (title) => set({ articleTitle: title }),

  setEditedContent: (content) =>
    set((s) => ({
      editedContent: content,
      hasUnsavedChanges: content !== s.originalContent,
    })),

  setOriginalContent: (content) =>
    set({
      originalContent: content,
      editedContent: content,
      hasUnsavedChanges: false,
    }),

  revertContent: () =>
    set((s) => ({
      editedContent: s.originalContent,
      hasUnsavedChanges: false,
    })),

  setImages: (images) => set({ images }),

  updateImage: (index, updates) =>
    set((s) => ({
      images: s.images.map((img) =>
        img.index === index ? { ...img, ...updates } : img,
      ),
    })),

  removeImage: (index) =>
    set((s) => ({
      images: s.images.filter((img) => img.index !== index),
    })),

  setRerolling: (index, rerolling) =>
    set((s) => {
      const next = new Set(s.rerollingIndices);
      if (rerolling) next.add(index);
      else next.delete(index);
      return { rerollingIndices: next };
    }),

  setClaims: (claims) => set({ claims }),

  resolveClaim: (id, resolution, editedText) =>
    set((s) => ({
      claims: s.claims.map((c) =>
        c.id === id ? { ...c, resolution, editedText } : c,
      ),
      claimsDirty: true,
    })),

  markClaimsClean: () => set({ claimsDirty: false }),

  setSeoMetadata: (meta) =>
    set((s) => ({ seoMetadata: { ...s.seoMetadata, ...meta } })),
  setPublishStatus: (status) => set({ publishStatus: status }),
  setContentfulUrl: (url) => set({ contentfulUrl: url }),
  setSiteUrl: (url) => set({ siteUrl: url }),

  markFieldDirty: (field) =>
    set((s) => ({
      dirtyFields: new Set([...s.dirtyFields, field]),
    })),

  applySnapshot: (snapshot, mode) =>
    set((s) => {
      const updates: Partial<StudioState> = {};

      const shouldApply = (field: DirtyField, currentHasValue: boolean) =>
        mode === "merge" ? !s.dirtyFields.has(field) : !currentHasValue;

      if (
        shouldApply("content", !!s.originalContent) &&
        snapshot.content?.draft
      ) {
        updates.originalContent = snapshot.content.draft;
        updates.editedContent = snapshot.content.draft;
        updates.hasUnsavedChanges = false;
      }
      if (shouldApply("content", !!s.articleTitle) && snapshot.content?.title) {
        updates.articleTitle = snapshot.content.title;
      }
      if (
        shouldApply("images", s.images.length > 0) &&
        snapshot.images?.length
      ) {
        updates.images = snapshot.images.map((img) => ({
          url: img.url,
          alt: img.alt ?? "",
          prompt: img.prompt ?? "",
          afterHeading: img.afterHeading ?? "",
          type: (img.type ?? "inline") as ImageType,
          style: img.style ?? "",
          status: "ready" as ImageStatus,
          index: img.index,
        }));
      }
      if (shouldApply("seo", !!s.seoMetadata.title) && snapshot.seo) {
        updates.seoMetadata = {
          title: snapshot.seo.title ?? "",
          metaDescription: snapshot.seo.metaDescription ?? "",
          slug: snapshot.seo.slug ?? "",
          topicId: snapshot.seo.topicId ?? "",
          keyTakeaways: snapshot.seo.keyTakeaways ?? [],
          ctaText: snapshot.seo.ctaText ?? "",
          ctaUrl: snapshot.seo.ctaUrl ?? "",
        };
      }
      if (
        shouldApply("claims", s.claims.length > 0) &&
        snapshot.claims?.length
      ) {
        updates.claims = snapshot.claims;
      }

      return updates;
    }),

  reset: () =>
    set({
      activeSection: "config",
      unlockedSections: new Set<StudioSection>(["config"]),
      config: { ...DEFAULT_CONFIG },
      articleTitle: "",
      editedContent: null,
      originalContent: null,
      hasUnsavedChanges: false,
      images: [],
      rerollingIndices: new Set<number>(),
      claims: [],
      claimsDirty: false,
      seoMetadata: { ...DEFAULT_SEO },
      publishStatus: "idle",
      contentfulUrl: null,
      siteUrl: null,
      dirtyFields: new Set<DirtyField>(),
    }),
}));
