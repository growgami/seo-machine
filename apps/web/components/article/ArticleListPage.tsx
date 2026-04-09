"use client";

import type { Article } from "@/db/schema";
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
          slug, // Clean slug without timestamp
          content: defaultContent,
        },
        user.id,
      );

      setArticles((prev) => [newArticle, ...prev]);

      // Navigate to the new article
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
        <div className="max-w-desktop mx-auto py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <Spinner className="w-8 h-8" />
              <span className="ml-2 text-muted-foreground">
                Loading articles...
              </span>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen ">
      <div className="mx-auto max-w-desktop py-6 sm:px-6 lg:px-8">
        <div className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Article Review</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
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
        </div>

        {isError ? (
          <Card className="p-8">
            <div className="text-center space-y-3">
              <p className="text-muted-foreground">
                Failed to load articles. Please try again.
              </p>
              <Button variant="outline" onClick={loadArticles}>
                Retry
              </Button>
            </div>
          </Card>
        ) : articles.length === 0 ? (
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
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                </EmptyMedia>
                <EmptyTitle>No articles yet</EmptyTitle>
                <EmptyDescription>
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
          </Card>
        ) : (
          <div className="grid gap-4">
            {articles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                onDelete={handleDeleteArticle}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
