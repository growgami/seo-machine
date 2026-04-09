"use client";

import type { ImageGeneration } from "@/db/schema";
import { Delete02Icon, Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

interface ImageGenerationCardProps {
  task: ImageGeneration;
  onArchive: (id: string) => void;
}

const statusColors: Record<string, string> = {
  "not-started": "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  pending: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  running: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  complete: "bg-green-500/15 text-green-600 dark:text-green-400",
  error: "bg-red-500/15 text-red-600 dark:text-red-400",
};

export function ImageGenerationCard({
  task,
  onArchive,
}: ImageGenerationCardProps) {
  const metadata = task.metadata;
  const imageCount = task.data?.images?.length ?? 0;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <Link
          href={`/image-generation/${task.id}`}
          className="flex-1 min-w-0 hover:opacity-80 transition-opacity"
        >
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 p-2 bg-muted rounded-lg">
              <HugeiconsIcon icon={Image01Icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base truncate">{task.title}</CardTitle>
              <CardDescription className="text-sm truncate mt-1">
                {metadata?.description || "No description"}
              </CardDescription>
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2 ml-4 shrink-0">
          {imageCount > 0 && (
            <span className="text-sm text-muted-foreground">
              {imageCount} {imageCount === 1 ? "image" : "images"}
            </span>
          )}
          <Badge className={statusColors[task.status] ?? statusColors.pending}>
            {task.status}
          </Badge>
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
            className="text-muted-foreground hover:text-destructive"
          >
            <HugeiconsIcon icon={Delete02Icon} className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {metadata && (
        <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
          <span>Variations: {metadata.variationCount}</span>
          <span>Images per desc: {metadata.imagesPerDescription}</span>
        </div>
      )}
    </Card>
  );
}
