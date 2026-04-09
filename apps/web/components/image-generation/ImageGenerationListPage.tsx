"use client";

import type { ImageGeneration } from "@/db/schema";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth/hooks";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import {
  archivePreviewImageGeneration,
  createPreviewImageGeneration,
  listPreviewImageGenerations,
} from "@/lib/preview/image-generation";

import {
  archiveImageGeneration,
  createImageGeneration,
  getUserImageGenerations,
} from "../../app/(main)/image-generation/_actions";
import { ImageGenerationCard } from "./ImageGenerationCard";

export function ImageGenerationListPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [tasks, setTasks] = useState<ImageGeneration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (user) {
      loadTasks();
    }
  }, [user]);

  const loadTasks = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      setIsError(false);
      const userTasks = PREVIEW_MODE
        ? listPreviewImageGenerations(user.id)
        : await getUserImageGenerations(user.id);
      setTasks(userTasks);
    } catch (error) {
      console.error("Failed to load image generations:", error);
      toast.error("Failed to load image generations");
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTask = async () => {
    if (isCreating || !user) return;

    try {
      setIsCreating(true);

      const newTask = PREVIEW_MODE
        ? createPreviewImageGeneration(user.id, {
            title: "Untitled Image Generation",
            metadata: {
              title: "Untitled Image Generation",
              description: "",
              variationCount: 2,
              imagesPerDescription: 2,
            },
          })
        : await createImageGeneration(
            {
              title: "Untitled Image Generation",
              metadata: {
                title: "Untitled Image Generation",
                description: "",
                variationCount: 2,
                imagesPerDescription: 2,
              },
            },
            user.id,
          );

      setTasks((prev) => [newTask, ...prev]);
      router.push(`/image-generation/${newTask.id}`);
    } catch (error) {
      console.error("Failed to create image generation:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to create image generation",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleArchiveTask = async (id: string) => {
    if (!user) return;

    try {
      if (PREVIEW_MODE) {
        archivePreviewImageGeneration(id, user.id);
      } else {
        await archiveImageGeneration(id, user.id);
      }
      setTasks((prev) => prev.filter((task) => task.id !== id));
      toast.success("Image generation archived successfully");
    } catch (error) {
      console.error("Failed to archive image generation:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to archive image generation",
      );
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <div className="max-w-desktop mx-auto py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <Spinner className="w-8 h-8" />
              <span className="ml-2 text-muted-foreground">
                Loading image generations...
              </span>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-desktop py-6 sm:px-6 lg:px-8">
        <div className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Image Generation</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Generate AI images from article descriptions.
              </p>
            </div>
            <Button
              onClick={handleCreateTask}
              disabled={isCreating}
              className="shrink-0"
            >
              {isCreating ? (
                <>
                  <Spinner className="w-4 h-4 mr-2" />
                  Creating...
                </>
              ) : (
                "New Generation"
              )}
            </Button>
          </div>
        </div>

        {isError ? (
          <Card className="p-8">
            <div className="text-center space-y-3">
              <p className="text-muted-foreground">
                Failed to load image generations. Please try again.
              </p>
              <Button variant="outline" onClick={loadTasks}>
                Retry
              </Button>
            </div>
          </Card>
        ) : tasks.length === 0 ? (
          <Card className="p-4">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <svg
                    className="w-8 h-8"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </EmptyMedia>
                <EmptyTitle>No image generations yet</EmptyTitle>
                <EmptyDescription>
                  Create your first image generation to get started.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={handleCreateTask} disabled={isCreating}>
                  {isCreating ? (
                    <>
                      <Spinner className="w-4 h-4 mr-2" />
                      Creating...
                    </>
                  ) : (
                    "Create your first generation"
                  )}
                </Button>
              </EmptyContent>
            </Empty>
          </Card>
        ) : (
          <div className="grid gap-4">
            {tasks.map((task) => (
              <ImageGenerationCard
                key={task.id}
                task={task}
                onArchive={handleArchiveTask}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
