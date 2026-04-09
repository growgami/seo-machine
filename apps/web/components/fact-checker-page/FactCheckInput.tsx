"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { htmlToMarkdown } from "@/lib/rich-text";

import { createFactCheckRun } from "../../app/(main)/fact-checker/_actions";

interface FactCheckInputProps {
  onSubmit: (run: { id: string }) => void;
  userId: string;
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

export function FactCheckInput({ onSubmit, userId }: FactCheckInputProps) {
  const [title, setTitle] = useState("");
  const [articleContent, setArticleContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const wordCount = countWords(articleContent);
  const charCount = articleContent.length;
  const canSubmit = articleContent.trim().length > 0 && !isSubmitting;

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const html = e.clipboardData.getData("text/html");
      if (!html) return; // No HTML — let default plain-text paste happen

      e.preventDefault();

      const markdown = htmlToMarkdown(html);

      const textarea = textareaRef.current;
      if (!textarea) {
        setArticleContent((prev) => prev + markdown);
        return;
      }

      // Insert at cursor position, replacing any selection
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const before = articleContent.slice(0, start);
      const after = articleContent.slice(end);
      const newContent = before + markdown + after;
      setArticleContent(newContent);

      // Restore cursor position after the inserted text
      requestAnimationFrame(() => {
        textarea.selectionStart = start + markdown.length;
        textarea.selectionEnd = start + markdown.length;
      });
    },
    [articleContent],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!canSubmit) return;

    setIsSubmitting(true);

    try {
      // Auto-generate title from first non-empty line if title is empty
      let resolvedTitle = title.trim();
      if (!resolvedTitle) {
        const firstLine = articleContent
          .split("\n")
          .find((line) => line.trim().length > 0);
        resolvedTitle = firstLine
          ? firstLine.trim().slice(0, 80)
          : "Untitled Check";
      }

      const run = await createFactCheckRun(
        { title: resolvedTitle, articleContent },
        userId,
      );
      onSubmit({ id: run.id });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create fact check",
      );
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fc-title">Title</Label>
        <Input
          id="fc-title"
          placeholder="Article title (optional)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fc-content">Article Content</Label>
        <Textarea
          ref={textareaRef}
          id="fc-content"
          placeholder="Paste your article text here..."
          rows={12}
          value={articleContent}
          onChange={(e) => setArticleContent(e.target.value)}
          onPaste={handlePaste}
          disabled={isSubmitting}
          className="min-h-[200px]"
        />
        <p className="text-xs text-muted-foreground text-right">
          {wordCount} word{wordCount !== 1 ? "s" : ""} / {charCount} character
          {charCount !== 1 ? "s" : ""}
        </p>
      </div>

      <Button type="submit" disabled={!canSubmit} className="w-full">
        {isSubmitting ? (
          <>
            <Spinner className="w-4 h-4 mr-2" />
            Running Fact Check...
          </>
        ) : (
          "Run Fact Check"
        )}
      </Button>
    </form>
  );
}
