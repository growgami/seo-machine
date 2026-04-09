export interface PublisherAssetPlanItem {
  kind: "hero" | "inline";
  title: string;
  description: string;
  altText: string;
  aspectRatio: string;
  stylePreset: "default";
  placementHeading?: string;
}

export interface PublisherAssetRecord extends PublisherAssetPlanItem {
  cloudinaryUrl: string;
  contentfulAssetId?: string;
}

export interface PublisherAssetManifest {
  hero?: PublisherAssetRecord;
  inline: PublisherAssetRecord[];
}

export interface PublisherData {
  contentfulEntryId?: string;
  contentfulEditorUrl?: string;
  contentfulStatus: "draft" | "published" | "error" | "skipped";
  slug: string;
  title: string;
  summary: string;
  utmLink: string;
  readTime: number;
  author: string;
  topics: string[];
  keyTakeaways: string[];
  heroAssetId?: string;
  inlineAssetIds?: string[];
  assetManifest?: PublisherAssetManifest;
  googleDocsUrl?: string;
  publishedAt?: string;
  error?: string;
}

export interface ContentfulEntryFields {
  internalName: string;
  slug: string;
  title: string;
  summary?: string;
  content: unknown;
  metaDescription: string;
  heroImage?: { sys: { type: "Link"; linkType: "Asset"; id: string } };
  topics: Array<{ sys: { type: "Link"; linkType: "Entry"; id: string } }>;
  estimatedTimeToRead: string;
  publishedDate: string;
  contentSource?: string;
}

export interface ContentfulDraftResult {
  entryId: string;
  editorUrl?: string;
}
