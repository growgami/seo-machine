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
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          Publish
        </h2>
        <p className="text-[14px] text-muted-foreground mt-1">
          Review the final article and configure SEO before publishing.
        </p>
      </div>

      {publishStatus === "published" && contentfulUrl && (
        <div className="border-l-2 border-l-emerald-500 dark:border-l-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 rounded-r-md pl-4 pr-3 py-2">
          <p className="text-[13px] text-emerald-700 dark:text-emerald-300">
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
        <div className="border-l-2 border-l-destructive pl-4">
          <p className="text-[13px] text-destructive">
            Publish failed. Check the backend logs and try again.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="flex flex-col gap-3">
          <span className="text-[13px] font-medium text-foreground">
            Final Article
          </span>
          <Card className="max-h-[720px] overflow-y-auto [scrollbar-width:thin]">
            <CardContent className="px-6 py-5">
              {content ? (
                <Markdown variant="article">{content}</Markdown>
              ) : (
                <p className="text-[13px] text-muted-foreground italic">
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
                className="text-[13px] font-medium text-foreground"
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
                className={`text-[12px] ${seoMetadata.title.length > 60 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}
              >
                {seoMetadata.title.length} chars
                {seoMetadata.title.length > 60 &&
                  " — may be truncated in search results"}
              </p>
            </div>

            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-meta"
                className="text-[13px] font-medium text-foreground"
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
                className={`text-[12px] ${seoMetadata.metaDescription.length > 160 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}
              >
                {seoMetadata.metaDescription.length} chars
                {seoMetadata.metaDescription.length > 160 &&
                  " — may be truncated in search results"}
              </p>
            </div>

            <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <Label
                htmlFor="seo-slug"
                className="text-[13px] font-medium text-foreground"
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
                className="text-[13px] font-medium text-foreground"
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
                className="text-[13px] font-medium text-foreground"
              >
                Key Takeaways{" "}
                <span className="text-muted-foreground font-normal text-[12px]">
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
                  className="text-[13px] font-medium text-foreground"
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
                  className="text-[13px] font-medium text-foreground"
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

            <div className="mt-4 p-4 rounded-lg border bg-card">
              <p className="text-xs text-muted-foreground mb-2">
                Search Preview
              </p>
              <div className="space-y-0.5">
                <p className="text-blue-600 dark:text-blue-400 text-sm font-medium truncate">
                  {seoMetadata.title
                    ? seoMetadata.title.length > 60
                      ? `${seoMetadata.title.slice(0, 60)}…`
                      : seoMetadata.title
                    : "Page Title"}
                </p>
                <p className="text-emerald-700 dark:text-emerald-500 text-xs truncate">
                  example.com/learn/{seoMetadata.slug || "page-slug"}
                </p>
                <p className="text-muted-foreground text-xs line-clamp-2">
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
