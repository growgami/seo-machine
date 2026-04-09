"use client";

import { useEffect, useRef, useState } from "react";
import { useStudioStore } from "@/stores/studio-store";
import { Markdown } from "@/components/ui/markdown";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { apiFetch } from "@/lib/api-fetch";

const AUTOSAVE_DELAY = 2000;

interface EditorSectionProps {
  workflowId: string;
}

export function EditorSection({ workflowId }: EditorSectionProps) {
  const {
    editedContent,
    originalContent,
    hasUnsavedChanges,
    articleTitle,
    setEditedContent,
    setArticleTitle,
    revertContent,
    markFieldDirty,
  } = useStudioStore();

  const title = articleTitle;
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSavedOnce, setHasSavedOnce] = useState(false);

  const content = editedContent ?? originalContent ?? "";

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const save = async (contentToSave: string) => {
    setIsSaving(true);
    try {
      const currentTitle = useStudioStore.getState().articleTitle;
      await apiFetch(`/article/studio/${workflowId}/content`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: contentToSave, title: currentTitle }),
      });
      setHasSavedOnce(true);
    } catch {
      toast.error("Autosave failed — your changes are only local");
    } finally {
      setIsSaving(false);
    }
  };

  const handleContentChange = (value: string) => {
    setEditedContent(value);
    markFieldDirty("content");
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => save(value), AUTOSAVE_DELAY);
  };

  const handleTitleChange = (value: string) => {
    setArticleTitle(value);
    markFieldDirty("content");
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    const currentContent =
      useStudioStore.getState().editedContent ??
      useStudioStore.getState().originalContent ??
      "";
    autosaveTimer.current = setTimeout(
      () => save(currentContent),
      AUTOSAVE_DELAY,
    );
  };

  useEffect(() => {
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, [workflowId]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Edit Article
          </h2>
          <p className="text-[14px] text-muted-foreground mt-1">
            Edit markdown, preview live.
          </p>
          {content && (
            <span className="text-[12px] text-muted-foreground font-mono tabular-nums">
              {wordCount.toLocaleString()} words · {readingTime} min read
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          {isSaving && (
            <span className="text-[13px] text-muted-foreground italic">
              Saving…
            </span>
          )}
          {!isSaving && hasUnsavedChanges && (
            <span className="text-[13px] text-amber-600 dark:text-amber-400">
              Unsaved
            </span>
          )}
          {!isSaving && !hasUnsavedChanges && hasSavedOnce && (
            <span className="text-[13px] text-emerald-600 dark:text-emerald-500 flex items-center gap-1">
              <Check size={14} />
              Saved
            </span>
          )}
          <AlertDialog>
            <AlertDialogTrigger>
              <button
                type="button"
                disabled={!hasUnsavedChanges}
                className={cn(
                  "text-[13px] underline-offset-4 transition-colors duration-150",
                  hasUnsavedChanges
                    ? "text-muted-foreground hover:text-foreground hover:underline"
                    : "text-muted-foreground/40 cursor-not-allowed",
                )}
              >
                Revert
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Revert changes?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will discard all your edits and restore the original
                  content.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={revertContent}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Revert
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label
          htmlFor="article-title"
          className="text-[13px] font-medium text-foreground"
        >
          Title
        </Label>
        <Input
          id="article-title"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Article title"
          className="rounded-lg text-base font-medium"
        />
      </div>

      <div className="w-full h-px bg-border" />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 min-h-[640px]">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-foreground">
            Markdown
          </span>
          <textarea
            className="flex-1 w-full h-full min-h-[600px] resize-none bg-muted/30 border border-border rounded-xl font-mono text-[13px] leading-relaxed px-4 py-3 placeholder:text-muted-foreground/40 focus:border-border focus:outline-none transition-colors duration-150 [scrollbar-width:thin]"
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Start writing in markdown…"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-foreground">
            Preview
          </span>
          <div className="flex-1 min-h-[600px] overflow-y-auto [scrollbar-width:thin]">
            <Card className="h-full rounded-xl">
              <CardContent className="px-5 py-4">
                {content ? (
                  <Markdown variant="article">{content}</Markdown>
                ) : (
                  <p className="text-[13px] text-muted-foreground italic">
                    Nothing to preview yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
