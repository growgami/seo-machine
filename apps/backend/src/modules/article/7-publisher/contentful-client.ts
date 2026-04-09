import { createClient } from "contentful-management";
import { env } from "../../../env";
import type { ContentfulDraftResult, ContentfulEntryFields } from "./model";

const CONTENT_TYPE_ID = env.CONTENTFUL_CONTENT_TYPE_ID;

export function isConfigured(): boolean {
  return !!(env.CONTENTFUL_MANAGEMENT_TOKEN && env.CONTENTFUL_SPACE_ID);
}

export function buildContentfulEditorUrl(entryId: string): string | undefined {
  if (!env.CONTENTFUL_SPACE_ID) {
    return undefined;
  }

  return `https://app.contentful.com/spaces/${env.CONTENTFUL_SPACE_ID}/environments/${env.CONTENTFUL_ENVIRONMENT || "master"}/entries/${entryId}`;
}

async function getEnvironment() {
  const client = createClient(
    { accessToken: env.CONTENTFUL_MANAGEMENT_TOKEN! },
    {
      type: "plain",
      defaults: {
        spaceId: env.CONTENTFUL_SPACE_ID!,
        environmentId: env.CONTENTFUL_ENVIRONMENT || "master",
      },
    },
  );
  return client;
}

export async function createDraftEntry(
  fields: ContentfulEntryFields,
): Promise<ContentfulDraftResult> {
  const client = await getEnvironment();

  const localized: Record<string, { "en-US": unknown }> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      localized[key] = { "en-US": value };
    }
  }

  const entry = await client.entry.create(
    { contentTypeId: CONTENT_TYPE_ID },
    { fields: localized },
  );

  return {
    entryId: entry.sys.id,
    editorUrl: buildContentfulEditorUrl(entry.sys.id),
  };
}

export async function publishEntry(
  entryId: string,
): Promise<ContentfulDraftResult> {
  const client = await getEnvironment();
  const entry = await client.entry.get({ entryId });
  const publishedEntry = await client.entry.publish({ entryId }, entry);

  return {
    entryId: publishedEntry.sys.id,
    editorUrl: buildContentfulEditorUrl(publishedEntry.sys.id),
  };
}

/** List published articles from Contentful */
export async function listPublishedArticles(limit = 20) {
  if (!isConfigured()) return [];
  const client = await getEnvironment();
  const entries = await client.entry.getMany({
    query: {
      content_type: CONTENT_TYPE_ID,
      order: "-sys.createdAt",
      limit,
      "sys.publishedAt[exists]": true,
    },
  });
  return entries.items.map((e) => ({
    entryId: e.sys.id,
    title:
      (e.fields as Record<string, { "en-US": string }>)?.title?.["en-US"] ?? "",
    slug:
      (e.fields as Record<string, { "en-US": string }>)?.slug?.["en-US"] ?? "",
    publishedAt: e.sys.publishedAt ?? e.sys.createdAt,
    editorUrl: buildContentfulEditorUrl(e.sys.id),
  }));
}

/** Helper to build Contentful link object for assets */
export function assetLink(assetId: string) {
  return {
    sys: { type: "Link" as const, linkType: "Asset" as const, id: assetId },
  };
}

/** Helper to build Contentful link object for entries */
export function entryLink(entryId: string) {
  return {
    sys: { type: "Link" as const, linkType: "Entry" as const, id: entryId },
  };
}

/** Fetch all topic entries from Contentful and return a map of slug/displayName → entryId */
export async function resolveTopicLinks(
  tags: string[],
): Promise<Array<{ sys: { type: "Link"; linkType: "Entry"; id: string } }>> {
  const FUNDAMENTALS_ID = env.CONTENTFUL_FALLBACK_TOPIC_ID;
  const client = await getEnvironment();

  try {
    const entries = await client.entry.getMany({
      query: { content_type: "topic", limit: 100 },
    });

    const topicMap: Array<{ id: string; name: string; slug: string }> =
      entries.items.map((e) => ({
        id: e.sys.id,
        name: (
          (e.fields as Record<string, { "en-US": string }>)?.displayName?.[
            "en-US"
          ] ?? ""
        ).toLowerCase(),
        slug: (
          (e.fields as Record<string, { "en-US": string }>)?.slug?.["en-US"] ??
          ""
        ).toLowerCase(),
      }));

    const matched = new Set<string>();
    for (const tag of tags) {
      const lower = tag.toLowerCase();
      const hit = topicMap.find(
        (t) => t.name.length > 0 && (t.name === lower || t.slug === lower),
      );
      if (hit) matched.add(hit.id);
    }

    if (matched.size === 0 && FUNDAMENTALS_ID) matched.add(FUNDAMENTALS_ID);
    if (matched.size === 0) {
      console.warn(
        "[Publisher] No topic matches found and no fallback topic ID configured",
      );
      return [];
    }
    return [...matched].map((id) => entryLink(id));
  } catch (e) {
    console.warn(
      "[Publisher] resolveTopicLinks failed, falling back to FUNDAMENTALS:",
      e,
    );
    return FUNDAMENTALS_ID ? [entryLink(FUNDAMENTALS_ID)] : [];
  }
}

export async function uploadAsset(url: string, title: string): Promise<string> {
  const client = await getEnvironment();

  // Detect content type from URL
  const isJpeg = /\.jpe?g($|\?)/i.test(url);
  const isWebp = /\.webp($|\?)/i.test(url);
  const contentType = isJpeg
    ? "image/jpeg"
    : isWebp
      ? "image/webp"
      : "image/png";
  const extension = isJpeg ? ".jpg" : isWebp ? ".webp" : ".png";

  const asset = await client.asset.create(
    {},
    {
      fields: {
        title: { "en-US": title },
        file: {
          "en-US": {
            contentType,
            fileName: `${title.toLowerCase().replace(/\s+/g, "-")}${extension}`,
            upload: url,
          },
        },
      },
    },
  );

  await client.asset.processForAllLocales(
    {},
    asset as unknown as Parameters<typeof client.asset.processForAllLocales>[1],
  );

  // Poll until asset is processed before publishing
  let processed = await client.asset.get({ assetId: asset.sys.id });
  let retries = 0;
  while (!processed.fields.file?.["en-US"]?.url && retries < 60) {
    await new Promise((r) => setTimeout(r, 1000));
    processed = await client.asset.get({ assetId: asset.sys.id });
    retries++;
  }

  if (!processed.fields.file?.["en-US"]?.url) {
    throw new Error(
      `Asset ${asset.sys.id} failed to process after ${retries} retries`,
    );
  }

  await client.asset.publish({ assetId: asset.sys.id }, processed);

  return asset.sys.id;
}
