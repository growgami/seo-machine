"use client";

import type { EditorState, SerializedEditorState } from "lexical";
import { useCallback } from "react";

import { Editor } from "@/components/editor";

interface ArticleEditorProps {
  /** Initial content as Lexical JSON */
  initialContent?: SerializedEditorState;
  /** Placeholder text */
  placeholder?: string;
  /** Whether to show the lint panel */
  showLintPanel?: boolean;
  /** Callback when content changes */
  onChange?: (
    content: SerializedEditorState,
    text: string,
    editorState: EditorState,
  ) => void;
  /** Additional class name for the container */
  className?: string;
}

export function ArticleEditor({
  initialContent: _initialContent,
  placeholder = "Start writing your article...",
  showLintPanel = true,
  onChange,
  className,
}: ArticleEditorProps) {
  const handleEditorChange = useCallback(
    (text: string, editorState: EditorState) => {
      const content = editorState.toJSON();
      onChange?.(content, text, editorState);
    },
    [onChange],
  );

  return (
    <Editor
      placeholder={placeholder}
      showLintPanel={showLintPanel}
      onChange={handleEditorChange}
      className={className}
    />
  );
}
