"use client";

import type { ArticleGeneration } from "@/db/schema";
import Link from "next/link";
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
import {
  archivePreviewArticleWorkflow,
  createPreviewArticleWorkflow,
  listPreviewArticleWorkflows,
} from "@/lib/preview/article-generation";
import { PREVIEW_MODE } from "@/lib/preview-mode";

import {
  archiveArticleWorkflow,
  createArticleWorkflow,
  getUserArticleWorkflows,
} from "../../app/(main)/article-generation/_actions";
import { ArticleGenerationCard } from "./ArticleGenerationCard";

export function ArticleGenerationListPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [tasks, setTasks] = useState<ArticleGeneration[]>([]);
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
        ? listPreviewArticleWorkflows(user.id)
        : await getUserArticleWorkflows(user.id);
      setTasks(userTasks);
    } catch (error) {
      console.error("Failed to load workflows:", error);
      toast.error("Failed to load workflows");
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
        ? createPreviewArticleWorkflow(user.id, {
            title: "Untitled Article",
            metadata: {
              keywords: "",
              wordcount: { min: 1500, max: 2000 },
            },
          })
        : await createArticleWorkflow(
            {
              title: "Untitled Article",
              metadata: {
                keywords: "",
                wordcount: { min: 1500, max: 2000 },
              },
            },
            user.id,
          );

      setTasks((prev) => [newTask, ...prev]);
      router.push(`/article-generation/${newTask.id}`);
    } catch (error) {
      console.error("Failed to create workflow:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create workflow",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleArchiveTask = async (id: string) => {
    if (!user) return;

    try {
      if (PREVIEW_MODE) {
        archivePreviewArticleWorkflow(id, user.id);
      } else {
        await archiveArticleWorkflow(id, user.id);
      }
      setTasks((prev) => prev.filter((task) => task.id !== id));
      toast.success("Workflow archived successfully");
    } catch (error) {
      console.error("Failed to archive workflow:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to archive workflow",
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
                Loading workflows...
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
              <CardTitle className="text-2xl">Article Generation</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Create and manage AI article generation workflows.
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link href="/article-generation/new">
                <Button variant="default">New Article</Button>
              </Link>
              <Button
                onClick={handleCreateTask}
                disabled={isCreating}
                variant="outline"
              >
                {isCreating ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2" />
                    Creating...
                  </>
                ) : (
                  "Quick Workflow"
                )}
              </Button>
            </div>
          </div>
        </div>

        {isError ? (
          <Card className="p-8">
            <div className="text-center space-y-3">
              <p className="text-muted-foreground">
                Failed to load workflows. Please try again.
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
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                </EmptyMedia>
                <EmptyTitle>No workflows yet</EmptyTitle>
                <EmptyDescription>
                  Create your first article generation workflow to get started.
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
                    "Create your first workflow"
                  )}
                </Button>
              </EmptyContent>
            </Empty>
          </Card>
        ) : (
          <div className="grid gap-4">
            {tasks.map((task) => (
              <ArticleGenerationCard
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
