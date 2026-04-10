"use client";

import { useEffect, useRef, useCallback } from "react";
import { useStudioStore } from "@/stores/studio-store";
import { Markdown } from "@/components/ui/markdown";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api-fetch";

const SEO_SAVE_DELAY = 1500;

interface PublishSectionProps {
  workflowId: string;
}

export function PublishSection({ workflowId }: PublishSectionProps) {
  const {
    editedContent,
    originalContent,
    seoMetadata,
    publishStatus,
    contentfulUrl,
    setSeoMetadata,
    markFieldDirty,
  } = useStudioStore();

  const seoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saveSeo = useCallback(async () => {
    try {
      await apiFetch(`/article/studio/${workflowId}/seo`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: useStudioStore.getState().seoMetadata.title,
          metaDescription:
            useStudioStore.getState().seoMetadata.metaDescription,
          slug: useStudioStore.getState().seoMetadata.slug,
          topicId: useStudioStore.getState().seoMetadata.topicId,
          keyTakeaways: useStudioStore.getState().seoMetadata.keyTakeaways,
          ctaText: useStudioStore.getState().seoMetadata.ctaText || undefined,
          ctaUrl: useStudioStore.getState().seoMetadata.ctaUrl || undefined,
        }),
      });
    } catch {
      // non-blocking
    }
  }, [workflowId]);

  const handleSeoChange = useCallback(
    (updates: Parameters<typeof setSeoMetadata>[0]) => {
      setSeoMetadata(updates);
      markFieldDirty("seo");
      if (seoSaveTimer.current) clearTimeout(seoSaveTimer.current);
      seoSaveTimer.current = setTimeout(saveSeo, SEO_SAVE_DELAY);
    },
    [setSeoMetadata, saveSeo],
  );

  useEffect(() => {
    return () => {
      if (seoSaveTimer.current) clearTimeout(seoSaveTimer.current);
    };
  }, []);

  const content = editedContent ?? originalContent ?? "";

  const handleKeyTakeawaysChange = (value: string) => {
    const lines = value.split("\n");
    handleSeoChange({ keyTakeaways: lines });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-heading">Publish</h2>
        <p className="text-caption mt-1">
          Review the final article and configure SEO before publishing.
        </p>
      </div>

      {publishStatus === "published" && contentfulUrl && (
        <div
          className="rounded-r-md pl-4 pr-3 py-2"
          style={{
            borderLeft: "2px solid var(--studio-success)",
            background: "var(--studio-success-bg)",
          }}
        >
          <p className="text-[13px]" style={{ color: "var(--studio-success)" }}>
            Published successfully.{" "}
            <a
              href={contentfulUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:opacity-80 transition-opacity duration-150"
            >
              View in Contentful
            </a>
          </p>
        </div>
      )}

      {publishStatus === "error" && (
        <div
          className="pl-4"
          style={{ borderLeft: "2px solid var(--studio-error)" }}
        >
          <p className="text-[13px]" style={{ color: "var(--studio-error)" }}>
            Publish failed. Check the backend logs and try again.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="flex flex-col gap-3">
          <span className="text-overline">Final Article</span>
          <Card className="max-h-[720px] overflow-y-auto [scrollbar-width:thin]">
            <CardContent className="px-6 py-5">
              {content ? (
                <Markdown variant="article">{content}</Markdown>
              ) : (
                <p
                  className="text-[13px] italic"
                  style={{ color: "var(--studio-text-3)" }}
                >
                  No content to preview.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-[13px]">SEO Metadata</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y divide-border">
            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-title"
                className="text-[13px] font-medium"
                style={{ color: "var(--studio-text-1)" }}
              >
                Title
              </Label>
              <Input
                id="seo-title"
                type="text"
                value={seoMetadata.title}
                onChange={(e) => handleSeoChange({ title: e.target.value })}
                placeholder="SEO title (50-60 chars)"
                className="rounded-lg"
              />
              <p
                className="text-[12px]"
                style={{
                  color:
                    seoMetadata.title.length > 60
                      ? "var(--studio-warning)"
                      : "var(--studio-text-3)",
                }}
              >
                {seoMetadata.title.length} chars
                {seoMetadata.title.length > 60 &&
                  " — may be truncated in search results"}
              </p>
            </div>

            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-meta"
                className="text-[13px] font-medium"
                style={{ color: "var(--studio-text-1)" }}
              >
                Meta Description
              </Label>
              <Textarea
                id="seo-meta"
                className="resize-none rounded-lg"
                rows={3}
                value={seoMetadata.metaDescription}
                onChange={(e) =>
                  handleSeoChange({ metaDescription: e.target.value })
                }
                placeholder="Meta description (150-160 chars)"
              />
              <p
                className="text-[12px]"
                style={{
                  color:
                    seoMetadata.metaDescription.length > 160
                      ? "var(--studio-warning)"
                      : "var(--studio-text-3)",
                }}
              >
                {seoMetadata.metaDescription.length} chars
                {seoMetadata.metaDescription.length > 160 &&
                  " — may be truncated in search results"}
              </p>
            </div>

            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-slug"
                className="text-[13px] font-medium"
                style={{ color: "var(--studio-text-1)" }}
              >
                Slug
              </Label>
              <Input
                id="seo-slug"
                type="text"
                value={seoMetadata.slug}
                onChange={(e) => handleSeoChange({ slug: e.target.value })}
                placeholder="url-friendly-slug"
                className="rounded-lg"
              />
            </div>

            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-topic"
                className="text-[13px] font-medium"
                style={{ color: "var(--studio-text-1)" }}
              >
                Topic ID
              </Label>
              <Input
                id="seo-topic"
                type="text"
                value={seoMetadata.topicId}
                onChange={(e) => handleSeoChange({ topicId: e.target.value })}
                placeholder="Contentful topic entry ID"
                className="rounded-lg"
              />
            </div>

            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-takeaways"
                className="text-[13px] font-medium"
                style={{ color: "var(--studio-text-1)" }}
              >
                Key Takeaways{" "}
                <span
                  className="font-normal text-[12px]"
                  style={{ color: "var(--studio-text-3)" }}
                >
                  (one per line)
                </span>
              </Label>
              <Textarea
                id="seo-takeaways"
                className="font-mono text-[13px] resize-none rounded-lg"
                rows={4}
                value={seoMetadata.keyTakeaways.join("\n")}
                onChange={(e) => handleKeyTakeawaysChange(e.target.value)}
                placeholder="Key takeaway 1&#10;Key takeaway 2"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="cta-text"
                  className="text-[13px] font-medium"
                  style={{ color: "var(--studio-text-1)" }}
                >
                  CTA Text
                </Label>
                <Input
                  id="cta-text"
                  type="text"
                  value={seoMetadata.ctaText}
                  onChange={(e) => handleSeoChange({ ctaText: e.target.value })}
                  placeholder="Learn more"
                  className="rounded-lg"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="cta-url"
                  className="text-[13px] font-medium"
                  style={{ color: "var(--studio-text-1)" }}
                >
                  CTA URL
                </Label>
                <Input
                  id="cta-url"
                  type="text"
                  value={seoMetadata.ctaUrl}
                  onChange={(e) => handleSeoChange({ ctaUrl: e.target.value })}
                  placeholder="https://…"
                  className="rounded-lg"
                />
              </div>
            </div>

            <div
              className="mt-4 p-4 rounded-lg"
              style={{
                border: "1px solid var(--studio-border)",
                background: "var(--surface-1)",
              }}
            >
              <p className="text-overline mb-2">Search Preview</p>
              <div className="space-y-0.5">
                <p
                  className="text-sm font-medium truncate"
                  style={{ color: "var(--studio-accent)" }}
                >
                  {seoMetadata.title
                    ? seoMetadata.title.length > 60
                      ? `${seoMetadata.title.slice(0, 60)}…`
                      : seoMetadata.title
                    : "Page Title"}
                </p>
                <p
                  className="text-xs truncate"
                  style={{ color: "var(--studio-success)" }}
                >
                  example.com/learn/{seoMetadata.slug || "page-slug"}
                </p>
                <p
                  className="text-xs line-clamp-2"
                  style={{ color: "var(--studio-text-2)" }}
                >
                  {seoMetadata.metaDescription
                    ? seoMetadata.metaDescription.length > 160
                      ? seoMetadata.metaDescription.slice(0, 160) + "…"
                      : seoMetadata.metaDescription
                    : "Meta description will appear here..."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
