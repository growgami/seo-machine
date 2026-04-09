"use client";

import type { LexicalEditor, RangeSelection } from "lexical";
import { $isLinkNode, type LinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import {
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  KEY_ESCAPE_COMMAND,
  SELECTION_CHANGE_COMMAND,
} from "lexical";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function getSelectedLinkNode(selection: RangeSelection): LinkNode | null {
  const nodes = selection.getNodes();

  for (const node of nodes) {
    const parent = node.getParent();
    if ($isLinkNode(parent)) {
      return parent;
    }
    if ($isLinkNode(node)) {
      return node;
    }
  }

  // Check if anchor or focus is inside a link
  const anchorNode = selection.anchor.getNode();
  const anchorParent = anchorNode.getParent();
  if ($isLinkNode(anchorParent)) {
    return anchorParent;
  }

  return null;
}

function positionFloatingElement(
  floatingElem: HTMLElement,
  targetRect: DOMRect | null,
  anchorElem: HTMLElement,
): void {
  if (targetRect === null) {
    floatingElem.style.opacity = "0";
    floatingElem.style.transform = "translate(-10000px, -10000px)";
    return;
  }

  const anchorRect = anchorElem.getBoundingClientRect();
  const floatingRect = floatingElem.getBoundingClientRect();

  // Calculate position relative to the anchor element's content area
  // We need to add scrollTop/scrollLeft because the floating element is positioned
  // relative to the anchor element's content, not its viewport position
  const top = targetRect.bottom - anchorRect.top + anchorElem.scrollTop + 8;
  let left = targetRect.left - anchorRect.left + anchorElem.scrollLeft;

  // Ensure the floating element doesn't go off-screen to the right
  if (left + floatingRect.width > anchorRect.width) {
    left = anchorRect.width - floatingRect.width - 8;
  }

  // Ensure it doesn't go off-screen to the left
  if (left < 0) {
    left = 8;
  }

  floatingElem.style.opacity = "1";
  floatingElem.style.transform = `translate(${left}px, ${top}px)`;
}

interface FloatingLinkEditorProps {
  editor: LexicalEditor;
  anchorElem: HTMLElement;
  linkNode: LinkNode;
  onClose: () => void;
}

function FloatingLinkEditor({
  editor,
  anchorElem,
  linkNode,
  onClose,
}: FloatingLinkEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [url, setUrl] = useState("");

  // Initialize URL from linkNode within editor read context
  useEffect(() => {
    editor.getEditorState().read(() => {
      setUrl(linkNode.getURL());
    });
  }, [editor, linkNode]);

  useEffect(() => {
    const floatingElem = editorRef.current;
    if (!floatingElem) return;

    const updatePosition = () => {
      editor.getEditorState().read(() => {
        const linkDOM = editor.getElementByKey(linkNode.getKey());
        if (linkDOM) {
          const linkRect = linkDOM.getBoundingClientRect();
          positionFloatingElement(floatingElem, linkRect, anchorElem);
        }
      });
    };

    updatePosition();

    // Update position on scroll/resize
    const scrollHandler = () => updatePosition();
    document.addEventListener("scroll", scrollHandler, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      document.removeEventListener("scroll", scrollHandler, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [editor, linkNode, anchorElem]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleSave = useCallback(() => {
    if (url.trim()) {
      let finalUrl = url.trim();
      if (!/^https?:\/\//i.test(finalUrl)) {
        finalUrl = `https://${finalUrl}`;
      }
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, finalUrl);
    }
    onClose();
  }, [editor, url, onClose]);

  const handleRemove = useCallback(() => {
    editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
    onClose();
  }, [editor, onClose]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSave();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [handleSave, onClose],
  );

  return createPortal(
    <div
      ref={editorRef}
      data-floating-link-editor
      className={cn(
        "absolute top-0 left-0 z-50",
        "flex items-center gap-1 p-2",
        "bg-popover border border-border rounded-lg shadow-lg",
        "transition-opacity duration-150",
      )}
      style={{ opacity: 0 }}
    >
      <Input
        ref={inputRef}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="https://"
        className="h-8 w-64 text-sm mr-1"
      />
      {/* Save button */}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 text-green-600 hover:text-green-700 hover:bg-green-100"
        onClick={handleSave}
        aria-label="Save link"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </Button>
      {/* Delete button */}
      <Button
        variant="destructive"
        size="icon"
        className="h-8 w-8 shrink-0"
        onClick={handleRemove}
        aria-label="Remove link"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
          <line x1="10" x2="10" y1="11" y2="17" />
          <line x1="14" x2="14" y1="11" y2="17" />
        </svg>
      </Button>
    </div>,
    anchorElem,
  );
}

export function FloatingLinkEditorPlugin() {
  const [editor] = useLexicalComposerContext();
  const [activeLinkNode, setActiveLinkNode] = useState<LinkNode | null>(null);
  const [anchorElem, setAnchorElem] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const rootElement = editor.getRootElement();
    if (rootElement) {
      // Find the relative positioned parent for the floating element
      const parent = rootElement.parentElement;
      if (parent) {
        setAnchorElem(parent);
      }
    }
  }, [editor]);

  useEffect(() => {
    const updateLinkEditor = () => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        // Only show floating editor when cursor is collapsed (clicked inside a link)
        // Not when selecting/highlighting text that includes a link
        if (selection.isCollapsed()) {
          const linkNode = getSelectedLinkNode(selection);
          setActiveLinkNode(linkNode);
        } else {
          setActiveLinkNode(null);
        }
      } else {
        setActiveLinkNode(null);
      }
    };

    return mergeRegister(
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          updateLinkEditor();
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        () => {
          if (activeLinkNode) {
            setActiveLinkNode(null);
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    );
  }, [editor, activeLinkNode]);

  // Close when clicking outside
  useEffect(() => {
    if (!activeLinkNode) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Check if click is inside the floating editor
      if (target.closest("[data-floating-link-editor]")) {
        return;
      }
      // Check if click is inside the link itself
      let linkDOM: HTMLElement | null = null;
      editor.getEditorState().read(() => {
        linkDOM = editor.getElementByKey(activeLinkNode.getKey());
      });
      if (linkDOM && (linkDOM as HTMLElement).contains(target)) {
        return;
      }
      setActiveLinkNode(null);
    };

    // Delay to avoid immediate close
    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [activeLinkNode, editor]);

  const handleClose = useCallback(() => {
    setActiveLinkNode(null);
  }, []);

  if (!activeLinkNode || !anchorElem) {
    return null;
  }

  return (
    <FloatingLinkEditor
      editor={editor}
      anchorElem={anchorElem}
      linkNode={activeLinkNode}
      onClose={handleClose}
    />
  );
}
