"use client";

import type { ImageGeneration } from "@/db/schema";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { PageTransition } from "@/components/ui/page-transition";
import { Spinner } from "@/components/ui/spinner";
import { StaggerItem, StaggerList } from "@/components/ui/stagger-list";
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
        <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
          <div className="flex items-center justify-center py-16">
            <Spinner className="w-8 h-8" />
            <span className="ml-2 text-[var(--studio-text-2)]">
              Loading image generations...
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PageTransition>
      <div className="min-h-screen">
        <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-xl font-semibold text-[var(--studio-text-1)]">
                Image Generation
              </h1>
              <p className="text-sm text-[var(--studio-text-2)] mt-1">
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

          {isError ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-[var(--studio-text-2)] mb-6">
                Failed to load image generations. Please try again.
              </p>
              <Button variant="outline" onClick={loadTasks}>
                Retry
              </Button>
            </div>
          ) : tasks.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <svg
                    className="size-12 text-[var(--studio-text-3)]"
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
                <EmptyTitle className="text-lg font-medium text-[var(--studio-text-1)] mb-2">
                  No image generations yet
                </EmptyTitle>
                <EmptyDescription className="text-sm text-[var(--studio-text-2)] mb-6 max-w-sm">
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
          ) : (
            <StaggerList className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tasks.map((task) => (
                <StaggerItem key={task.id}>
                  <ImageGenerationCard
                    task={task}
                    onArchive={handleArchiveTask}
                  />
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
