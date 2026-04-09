"use client";

import type { EditorState, SerializedEditorState } from "lexical";
import type { Article } from "@/db/schema";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Editor } from "@/components/editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth/hooks";
import { generateSlug } from "@/lib/utils/slug";

import {
  getArticle,
  updateArticle,
} from "../../app/(main)/article-review/_actions";

interface ArticleReviewContainerProps {
  articleId: string;
  slug: string;
}

export function ArticleReviewContainer({
  articleId,
  slug,
}: ArticleReviewContainerProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [article, setArticle] = useState<Article | null>(null);
  const [title, setTitle] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [editorContent, setEditorContent] =
    useState<SerializedEditorState | null>(null);

  const originalArticleRef = useRef<{
    title: string;
    content: SerializedEditorState;
  } | null>(null);

  useEffect(() => {
    if (user) {
      loadArticle();
    }
  }, [articleId, user]);

  // Guard against accidental navigation when there are unsaved changes
  useEffect(() => {
    if (!hasChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasChanges]);

  const loadArticle = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      const loadedArticle = await getArticle(articleId, user.id);

      if (!loadedArticle) {
        toast.error("Article not found");
        router.push("/article-review");
        return;
      }

      // Verify slug matches
      if (loadedArticle.slug !== slug) {
        router.push(
          `/article-review/${loadedArticle.id}-${loadedArticle.slug}`,
        );
        return;
      }

      setArticle(loadedArticle);
      setTitle(loadedArticle.title);
      setEditorContent(loadedArticle.content as SerializedEditorState | null);

      originalArticleRef.current = {
        title: loadedArticle.title,
        content: loadedArticle.content as SerializedEditorState,
      };
    } catch (error) {
      console.error("Failed to load article:", error);
      toast.error("Failed to load article");
      router.push("/article-review");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    checkForChanges(newTitle, editorContent);
  };

  const handleContentChange = (_text: string, editorState: EditorState) => {
    const content = editorState.toJSON();
    setEditorContent(content);
    checkForChanges(title, content);
  };

  const checkForChanges = (
    currentTitle: string,
    currentContent: SerializedEditorState | null,
  ) => {
    if (!originalArticleRef.current) return;

    const titleChanged = currentTitle !== originalArticleRef.current.title;
    const contentChanged =
      JSON.stringify(currentContent) !==
      JSON.stringify(originalArticleRef.current.content);

    setHasChanges(titleChanged || contentChanged);
  };

  const handleSave = async () => {
    if (!article || isSaving || !user) return;

    try {
      setIsSaving(true);

      const newSlug = generateSlug(title);
      const updatedArticle = await updateArticle(
        {
          id: article.id,
          title,
          slug: newSlug,
          content: editorContent as object,
        },
        user.id,
      );

      setArticle(updatedArticle);
      originalArticleRef.current = {
        title: updatedArticle.title,
        content: updatedArticle.content as SerializedEditorState,
      };

      setHasChanges(false);

      // Update URL if slug changed
      if (updatedArticle.slug !== slug) {
        router.replace(
          `/article-review/${updatedArticle.id}-${updatedArticle.slug}`,
        );
      }

      toast.success("Article saved successfully");
    } catch (error) {
      console.error("Failed to save article:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save article",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    if (hasChanges) {
      if (
        confirm("You have unsaved changes. Are you sure you want to leave?")
      ) {
        router.push("/article-review");
      }
    } else {
      router.push("/article-review");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <Spinner className="w-8 h-8" />
              <span className="ml-2 text-muted-foreground">
                Loading article...
              </span>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="text-center">
              <h2 className="text-2xl font-semibold mb-2">Article not found</h2>
              <p className="text-muted-foreground mb-4">
                The article you're looking for doesn't exist or you don't have
                access to it.
              </p>
              <Button onClick={handleBack}>Back to Articles</Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto py-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
              <Button variant="outline" onClick={handleBack}>
                ← Back
              </Button>
              <div className="flex-1 max-w-2xl">
                <Input
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Article title..."
                  className="text-2xl font-semibold px-0 border-0 border-b-2 rounded-none focus-visible:ring-0 focus-visible:border-b-primary"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              {hasChanges && (
                <span className="text-sm text-muted-foreground mr-2">
                  Unsaved changes
                </span>
              )}
              <Button
                onClick={handleSave}
                disabled={!hasChanges || isSaving}
                className="flex-shrink-0"
              >
                {isSaving ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2" />
                    Saving...
                  </>
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Editor */}
        {editorContent !== null ? (
          <Editor
            initialContent={editorContent}
            isInitialContentJSON={true}
            placeholder="Start writing your article..."
            showLintPanel={true}
            onChange={handleContentChange}
            className="h-[calc(100vh-5rem)]"
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <Spinner className="w-8 h-8" />
            <span className="ml-2 text-muted-foreground">
              Loading editor...
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
