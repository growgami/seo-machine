"use client";

import { useState } from "react";
import { useStudioStore } from "@/stores/studio-store";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ImageOff } from "lucide-react";
import { apiFetch } from "@/lib/api-fetch";

interface ImageSectionProps {
  workflowId: string;
}

interface EditState {
  index: number;
  prompt: string;
}

export function ImageSection({ workflowId }: ImageSectionProps) {
  const {
    images,
    rerollingIndices,
    updateImage,
    removeImage,
    setRerolling,
    markFieldDirty,
  } = useStudioStore();
  const [expandedPrompts, setExpandedPrompts] = useState<Set<number>>(
    new Set(),
  );
  const [editState, setEditState] = useState<EditState | null>(null);
  const [brokenImages, setBrokenImages] = useState<Set<number>>(new Set());

  const handleReroll = async (index: number) => {
    const image = images.find((i) => i.index === index);
    if (!image) return;
    setRerolling(index, true);
    try {
      const res = await apiFetch(
        `/article/studio/${workflowId}/images/${index}/reroll`,
        {
          method: "POST",
          body: JSON.stringify({
            prompt: image.prompt,
            style: image.style ?? "isometric",
          }),
        },
      );
      if (res.ok) {
        const { data } = await res.json();
        updateImage(index, { url: data.url, status: "ready" });
        markFieldDirty("images");
      }
    } catch {
      updateImage(index, { status: "error" });
    } finally {
      setRerolling(index, false);
    }
  };

  const handleSaveAndReroll = async () => {
    if (!editState) return;
    updateImage(editState.index, { prompt: editState.prompt });
    markFieldDirty("images");
    const currentIndex = editState.index;
    const currentPrompt = editState.prompt;
    setEditState(null);
    const image = useStudioStore
      .getState()
      .images.find((i) => i.index === currentIndex);
    if (!image) return;
    setRerolling(currentIndex, true);
    try {
      const res = await apiFetch(
        `/article/studio/${workflowId}/images/${currentIndex}/reroll`,
        {
          method: "POST",
          body: JSON.stringify({
            prompt: currentPrompt,
            style: image.style ?? "isometric",
          }),
        },
      );
      if (res.ok) {
        const { data } = await res.json();
        updateImage(currentIndex, { url: data.url, status: "ready" });
      }
    } catch {
      updateImage(currentIndex, { status: "error" });
    } finally {
      setRerolling(currentIndex, false);
    }
  };

  const togglePrompt = (index: number) => {
    setExpandedPrompts((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  if (images.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <div
          className="size-12 rounded-xl flex items-center justify-center"
          style={{
            background: "var(--surface-2)",
            border: "1px solid var(--studio-border)",
          }}
        >
          <svg
            className="size-5"
            style={{ color: "var(--studio-text-3)" }}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z"
            />
          </svg>
        </div>
        <p className="text-caption">No images yet.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-heading">Article Images</h2>
        <p className="text-caption mt-1">Review and manage generated images.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {images.map((image) => {
          const isRerolling = rerollingIndices.has(image.index);
          const isExpanded = expandedPrompts.has(image.index);
          const isEditing = editState?.index === image.index;

          return (
            <Card
              key={image.index}
              className="p-0 gap-0 hover:shadow-md transition-shadow duration-150"
            >
              <div className="relative aspect-[16/10] bg-muted overflow-hidden">
                {isRerolling ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                    <div className="size-5 rounded-full border-2 border-muted-foreground/30 border-t-foreground animate-spin" />
                  </div>
                ) : image.status === "error" ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-muted">
                    <p className="text-[12px] text-destructive/80">
                      Failed to load
                    </p>
                  </div>
                ) : brokenImages.has(image.index) ? (
                  <div className="absolute inset-0 bg-muted rounded-t-lg flex items-center justify-center">
                    <ImageOff className="size-8 text-muted-foreground" />
                  </div>
                ) : (
                  /* biome-ignore lint/performance/noImgElement: external URLs with onError fallback not compatible with next/image */
                  <img
                    src={image.url}
                    alt={image.alt}
                    className="w-full h-full object-cover"
                    onError={() =>
                      setBrokenImages((prev) => new Set(prev).add(image.index))
                    }
                  />
                )}
              </div>

              <CardContent className="px-4 py-3 flex flex-col gap-2">
                <span className="text-overline capitalize">{image.type}</span>

                {image.afterHeading && (
                  <p
                    className="studio-mono text-[11px] truncate"
                    style={{ color: "var(--studio-text-3)" }}
                  >
                    after: {image.afterHeading}
                  </p>
                )}

                <p
                  className="text-[12px] leading-relaxed"
                  style={{ color: "var(--studio-text-2)" }}
                >
                  {image.alt}
                </p>

                {isEditing ? (
                  <div className="flex flex-col gap-1.5 mt-1">
                    <textarea
                      className="w-full text-[12px] font-mono rounded-lg border border-border bg-muted/30 px-3 py-2 resize-none focus:outline-none text-foreground"
                      rows={3}
                      value={editState.prompt}
                      onChange={(e) =>
                        setEditState({
                          index: image.index,
                          prompt: e.target.value,
                        })
                      }
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleSaveAndReroll}
                        className="flex-1 text-[12px]"
                      >
                        Save & Reroll
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          if (!editState) return;
                          updateImage(editState.index, {
                            prompt: editState.prompt,
                          });
                          try {
                            await apiFetch(
                              `/article/studio/${workflowId}/images`,
                              {
                                method: "PUT",
                                body: JSON.stringify({
                                  images: useStudioStore
                                    .getState()
                                    .images.map((img) =>
                                      img.index === editState.index
                                        ? {
                                            ...img,
                                            prompt: editState.prompt,
                                          }
                                        : img,
                                    )
                                    .map((img) => ({
                                      index: img.index,
                                      type: img.type,
                                      url: img.url,
                                      alt: img.alt,
                                      prompt: img.prompt,
                                      afterHeading: img.afterHeading,
                                      style: img.style,
                                    })),
                                }),
                              },
                            );
                          } catch {
                            // non-blocking
                          }
                          setEditState(null);
                        }}
                        className="text-[12px]"
                      >
                        Save Only
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditState(null)}
                        className="text-[12px]"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => togglePrompt(image.index)}
                    className="text-left min-h-8 h-auto px-0 py-0 hover:opacity-70 hover:bg-transparent whitespace-normal justify-start"
                  >
                    <span className="text-[12px] font-mono text-muted-foreground/60 leading-relaxed">
                      {isExpanded
                        ? image.prompt
                        : image.prompt.slice(0, 80) +
                          (image.prompt.length > 80 ? "…" : "")}
                    </span>
                    {image.prompt.length > 80 && (
                      <span className="text-[12px] text-muted-foreground ml-1 underline underline-offset-2">
                        {isExpanded ? "less" : "more"}
                      </span>
                    )}
                  </Button>
                )}

                {!isEditing && (
                  <div
                    className="flex items-center gap-3 pt-2 mt-1"
                    style={{ borderTop: "1px solid var(--studio-border)" }}
                  >
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleReroll(image.index)}
                      disabled={isRerolling}
                      className="text-[12px] text-muted-foreground hover:text-foreground"
                    >
                      Reroll
                    </Button>
                    <span className="text-border select-none">·</span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        setEditState({
                          index: image.index,
                          prompt: image.prompt,
                        })
                      }
                      disabled={isRerolling}
                      className="text-[12px] text-muted-foreground hover:text-foreground"
                    >
                      Edit
                    </Button>
                    <span className="text-border select-none">·</span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => removeImage(image.index)}
                      disabled={isRerolling}
                      className="text-[12px] text-muted-foreground hover:text-destructive ml-auto"
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
