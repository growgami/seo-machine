"use client";

import type { ImageGeneration } from "@/db/schema";
import { Delete02Icon, Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

interface ImageGenerationCardProps {
  task: ImageGeneration;
  onArchive: (id: string) => void;
}

const statusClasses: Record<string, string> = {
  "not-started": "bg-[var(--surface-2)] text-[var(--studio-text-3)]",
  pending: "bg-[var(--studio-warning-bg)] text-[var(--studio-warning)]",
  running: "bg-[var(--studio-accent-bg)] text-[var(--studio-accent)]",
  complete: "bg-[var(--studio-success-bg)] text-[var(--studio-success)]",
  error: "bg-[var(--studio-error-bg)] text-[var(--studio-error)]",
};

export function ImageGenerationCard({
  task,
  onArchive,
}: ImageGenerationCardProps) {
  const metadata = task.metadata;
  const imageCount = task.data?.images?.length ?? 0;

  return (
    <div className="hover-card bg-[var(--surface-1)] border border-[var(--studio-border)] rounded-xl group p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClasses[task.status] ?? statusClasses.pending}`}
        >
          {task.status}
        </span>
        <div className="flex items-center gap-2 -mt-1 -mr-1 shrink-0">
          {imageCount > 0 && (
            <span className="text-xs text-[var(--studio-text-3)]">
              {imageCount} {imageCount === 1 ? "image" : "images"}
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.preventDefault();
              if (
                confirm(
                  "Are you sure you want to delete this image generation?",
                )
              ) {
                onArchive(task.id);
              }
            }}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 text-[var(--studio-text-3)] hover:text-[var(--studio-error)] hover:bg-[var(--studio-error-bg)]"
          >
            <HugeiconsIcon icon={Delete02Icon} className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Link
        href={`/image-generation/${task.id}`}
        className="block hover:opacity-80 transition-opacity"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="flex-shrink-0 p-2 bg-[var(--surface-2)] rounded-lg">
            <HugeiconsIcon
              icon={Image01Icon}
              className="w-5 h-5 text-[var(--studio-text-2)]"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-[var(--studio-text-1)] text-sm truncate">
              {task.title}
            </p>
            <p className="text-xs text-[var(--studio-text-3)] truncate mt-0.5">
              {metadata?.description || "No description"}
            </p>
          </div>
        </div>

        {metadata && (
          <div className="flex gap-4 text-xs text-[var(--studio-text-3)]">
            <span>Variations: {metadata.variationCount}</span>
            <span>Images per desc: {metadata.imagesPerDescription}</span>
          </div>
        )}
      </Link>
    </div>
  );
}
