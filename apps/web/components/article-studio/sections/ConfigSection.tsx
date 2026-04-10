"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStudioStore } from "@/stores/studio-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ARTICLE_TYPE_LABELS,
  TONE_LABELS,
  LENGTH_LABELS,
} from "@/types/studio";
import type { ArticleType, TargetLength, Tone } from "@/types/studio";
import { apiFetch } from "@/lib/api-fetch";

export function ConfigSection() {
  const router = useRouter();
  const { config, setConfig, unlockSection, setActiveSection } =
    useStudioStore();

  const [topic, setTopic] = useState(config.topic);
  const [articleType, setArticleType] = useState<ArticleType>(
    config.articleType,
  );
  const [targetLength, setTargetLength] = useState<TargetLength>(
    config.targetLength,
  );
  const [tone, setTone] = useState<Tone>(config.tone);
  const [targetAudience, setTargetAudience] = useState(
    config.targetAudience ?? "",
  );
  const [brandVoice, setBrandVoice] = useState(config.brandVoice ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const workflowId = crypto.randomUUID();

      await apiFetch(`/article/studio/${workflowId}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleType,
          targetLength,
          tone,
          targetAudience: targetAudience.trim() || undefined,
          brandVoice: brandVoice.trim() || undefined,
        }),
      });

      const res = await apiFetch(`/article/pipeline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          workflowId,
          metadata: {
            keywords: topic.trim(),
          },
        }),
      });

      if (!res.ok) throw new Error(`Failed to create pipeline: ${res.status}`);

      setConfig({
        topic,
        articleType,
        targetLength,
        tone,
        targetAudience,
        brandVoice,
      });

      unlockSection("keywords");
      setActiveSection("keywords");
      router.push(`/article-generation/${workflowId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto w-full">
      <div
        className="rounded-2xl p-6"
        style={{
          background: "var(--surface-1)",
          border: "1px solid var(--studio-border)",
        }}
      >
        <div className="mb-6">
          <h1 className="text-heading">New Article</h1>
          <p className="text-caption mt-1">
            Configure your article parameters to start the generation pipeline.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="topic"
              className="text-[13px] font-medium"
              style={{ color: "var(--studio-text-1)" }}
            >
              Topic / Keyword
            </Label>
            <Input
              id="topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., how to pick a project management tool"
              required
              className="rounded-lg"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="article-type"
              className="text-[13px] font-medium"
              style={{ color: "var(--studio-text-1)" }}
            >
              Article Type
            </Label>
            <Select
              value={articleType}
              onValueChange={(v) => setArticleType(v as ArticleType)}
            >
              <SelectTrigger id="article-type" className="w-full rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.entries(ARTICLE_TYPE_LABELS) as [ArticleType, string][]
                ).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="target-length"
              className="text-[13px] font-medium"
              style={{ color: "var(--studio-text-1)" }}
            >
              Target Length
            </Label>
            <Select
              value={targetLength}
              onValueChange={(v) => setTargetLength(v as TargetLength)}
            >
              <SelectTrigger id="target-length" className="w-full rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.entries(LENGTH_LABELS) as [TargetLength, string][]
                ).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="tone"
              className="text-[13px] font-medium"
              style={{ color: "var(--studio-text-1)" }}
            >
              Tone
            </Label>
            <Select value={tone} onValueChange={(v) => setTone(v as Tone)}>
              <SelectTrigger id="tone" className="w-full rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(TONE_LABELS) as [Tone, string][]).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="target-audience"
              className="text-[13px] font-medium"
              style={{ color: "var(--studio-text-1)" }}
            >
              Target Audience{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </Label>
            <Input
              id="target-audience"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g., enterprise CFOs"
              className="rounded-lg"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="brand-voice"
              className="text-[13px] font-medium"
              style={{ color: "var(--studio-text-1)" }}
            >
              Brand Voice{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </Label>
            <textarea
              id="brand-voice"
              value={brandVoice}
              onChange={(e) => setBrandVoice(e.target.value)}
              placeholder="Describe your brand positioning and voice..."
              rows={3}
              className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none transition-colors duration-150"
              style={{
                background: "var(--surface-2)",
                border: "1px solid var(--studio-border)",
                color: "var(--studio-text-1)",
              }}
            />
          </div>

          {error && (
            <p className="text-[13px] text-destructive mt-1">{error}</p>
          )}

          <Button
            type="submit"
            disabled={isSubmitting || !topic.trim()}
            className="h-10 w-full rounded-lg bg-foreground text-background hover:bg-foreground/90 text-[13px] font-medium transition-colors duration-150"
          >
            {isSubmitting ? "Starting…" : "Start Generation"}
          </Button>
        </form>
      </div>
    </div>
  );
}
