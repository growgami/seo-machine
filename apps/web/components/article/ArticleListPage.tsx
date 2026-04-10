"use client";

import type { Article } from "@/db/schema";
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
import { generateSlug } from "@/lib/utils/slug";

import {
  createArticle,
  deleteArticle,
  getUserArticles,
} from "../../app/(main)/article-review/_actions";
import { ArticleCard } from "./ArticleCard";

export function ArticleListPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (user) {
      loadArticles();
    }
  }, [user]);

  const loadArticles = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      setIsError(false);
      const userArticles = await getUserArticles(user.id);
      setArticles(userArticles);
    } catch (error) {
      console.error("Failed to load articles:", error);
      toast.error("Failed to load articles");
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateArticle = async () => {
    if (isCreating || !user) return;

    try {
      setIsCreating(true);

      const title = "New Article";
      const slug = generateSlug(title);

      // Create a default empty content for Lexical editor
      const defaultContent = {
        root: {
          children: [
            {
              children: [],
              direction: "ltr",
              format: "",
              indent: 0,
              type: "paragraph",
              version: 1,
            },
          ],
          direction: "ltr",
          format: "",
          indent: 0,
          type: "root",
          version: 1,
        },
      };

      const newArticle = await createArticle(
        {
          title,
          slug,
          content: defaultContent,
        },
        user.id,
      );

      setArticles((prev) => [newArticle, ...prev]);
      router.push(`/article-review/${newArticle.id}-${newArticle.slug}`);
    } catch (error) {
      console.error("Failed to create article:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create article",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    if (!user) return;

    try {
      await deleteArticle(id, user.id);
      setArticles((prev) => prev.filter((article) => article.id !== id));
      toast.success("Article deleted successfully");
    } catch (error) {
      console.error("Failed to delete article:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to delete article",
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
              Loading articles...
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
                Article Review
              </h1>
              <p className="text-sm text-[var(--studio-text-2)] mt-1">
                Manage and edit your articles. Articles are private and only
                visible to you.
              </p>
            </div>
            <Button
              onClick={handleCreateArticle}
              disabled={isCreating}
              className="shrink-0"
            >
              {isCreating ? (
                <>
                  <Spinner className="w-4 h-4 mr-2" />
                  Creating...
                </>
              ) : (
                "New Article"
              )}
            </Button>
          </div>

          {isError ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-[var(--studio-text-2)] mb-6">
                Failed to load articles. Please try again.
              </p>
              <Button variant="outline" onClick={loadArticles}>
                Retry
              </Button>
            </div>
          ) : articles.length === 0 ? (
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
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                </EmptyMedia>
                <EmptyTitle className="text-lg font-medium text-[var(--studio-text-1)] mb-2">
                  No articles yet
                </EmptyTitle>
                <EmptyDescription className="text-sm text-[var(--studio-text-2)] mb-6 max-w-sm">
                  Create your first article to get started with the article
                  review system.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={handleCreateArticle} disabled={isCreating}>
                  {isCreating ? (
                    <>
                      <Spinner className="w-4 h-4 mr-2" />
                      Creating...
                    </>
                  ) : (
                    "Create your first article"
                  )}
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <StaggerList className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {articles.map((article) => (
                <StaggerItem key={article.id}>
                  <ArticleCard
                    article={article}
                    onDelete={handleDeleteArticle}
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
