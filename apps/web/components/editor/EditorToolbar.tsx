"use client";

import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/react/LexicalHorizontalRuleNode";
import {
  $createHeadingNode,
  $createQuoteNode,
  type HeadingTagType,
} from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_CRITICAL,
  FORMAT_TEXT_COMMAND,
  SELECTION_CHANGE_COMMAND,
} from "lexical";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { TableDialog, useTable } from "./plugins";

interface EditorToolbarProps {
  /** Optional children to render at the end of the toolbar (e.g., settings) */
  children?: React.ReactNode;
}

// Icon components for toolbar
function IconParagraph() {
  return (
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
      <path d="M13 4v16" />
      <path d="M17 4v16" />
      <path d="M19 4H9.5a4.5 4.5 0 0 0 0 9H13" />
    </svg>
  );
}

function IconH1() {
  return <span className="text-sm font-bold">H₁</span>;
}

function IconH2() {
  return <span className="text-sm font-bold">H₂</span>;
}

function IconH3() {
  return <span className="text-sm font-bold">H₃</span>;
}

function IconH4() {
  return <span className="text-sm font-bold">H₄</span>;
}

function IconH5() {
  return <span className="text-sm font-bold">H₅</span>;
}

function IconH6() {
  return <span className="text-sm font-bold">H₆</span>;
}

function IconQuote() {
  return (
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
      <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V21z" />
      <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" />
    </svg>
  );
}

function IconBulletList() {
  return (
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
      <line x1="8" x2="21" y1="6" y2="6" />
      <line x1="8" x2="21" y1="12" y2="12" />
      <line x1="8" x2="21" y1="18" y2="18" />
      <circle cx="3" cy="6" r="1" fill="currentColor" />
      <circle cx="3" cy="12" r="1" fill="currentColor" />
      <circle cx="3" cy="18" r="1" fill="currentColor" />
    </svg>
  );
}

function IconNumberedList() {
  return (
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
      <line x1="10" x2="21" y1="6" y2="6" />
      <line x1="10" x2="21" y1="12" y2="12" />
      <line x1="10" x2="21" y1="18" y2="18" />
      <text x="2" y="8" fontSize="8" fill="currentColor" stroke="none">
        1
      </text>
      <text x="2" y="14" fontSize="8" fill="currentColor" stroke="none">
        2
      </text>
      <text x="2" y="20" fontSize="8" fill="currentColor" stroke="none">
        3
      </text>
    </svg>
  );
}

function IconBold() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />
    </svg>
  );
}

function IconItalic() {
  return (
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
      <line x1="19" x2="10" y1="4" y2="4" />
      <line x1="14" x2="5" y1="20" y2="20" />
      <line x1="15" x2="9" y1="4" y2="20" />
    </svg>
  );
}

function IconUnderline() {
  return (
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
      <path d="M6 4v6a6 6 0 0 0 12 0V4" />
      <line x1="4" x2="20" y1="20" y2="20" />
    </svg>
  );
}

function IconStrikethrough() {
  return (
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
      <path d="M16 4H9a3 3 0 0 0-2.83 4" />
      <path d="M14 12a4 4 0 0 1 0 8H6" />
      <line x1="4" x2="20" y1="12" y2="12" />
    </svg>
  );
}

function IconLink() {
  return (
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
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function IconCode() {
  return (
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
      <polyline points="16,18 22,12 16,6" />
      <polyline points="8,6 2,12 8,18" />
    </svg>
  );
}

function IconTable() {
  return (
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
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <line x1="3" x2="21" y1="9" y2="9" />
      <line x1="3" x2="21" y1="15" y2="15" />
      <line x1="9" x2="9" y1="3" y2="21" />
      <line x1="15" x2="15" y1="3" y2="21" />
    </svg>
  );
}

function IconHorizontalRule() {
  return (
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
      <line x1="3" x2="21" y1="12" y2="12" />
    </svg>
  );
}

function IconSuperscript() {
  return (
    <span className="text-xs">
      X<sup className="text-[8px]">2</sup>
    </span>
  );
}

function IconSubscript() {
  return (
    <span className="text-xs">
      X<sub className="text-[8px]">2</sub>
    </span>
  );
}

function IconChevronDown() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function EditorToolbar({ children }: EditorToolbarProps) {
  const [editor] = useLexicalComposerContext();
  const {
    isDialogOpen: isTableDialogOpen,
    openTableDialog,
    closeDialog: closeTableDialog,
    insertTable,
  } = useTable();

  // Text format state
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isStrikethrough, setIsStrikethrough] = useState(false);
  const [isCode, setIsCode] = useState(false);
  const [isSubscript, setIsSubscript] = useState(false);
  const [isSuperscript, setIsSuperscript] = useState(false);
  const [isLink, setIsLink] = useState(false);

  // Update toolbar state based on selection
  const updateToolbar = useCallback(() => {
    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        setIsBold(selection.hasFormat("bold"));
        setIsItalic(selection.hasFormat("italic"));
        setIsUnderline(selection.hasFormat("underline"));
        setIsStrikethrough(selection.hasFormat("strikethrough"));
        setIsCode(selection.hasFormat("code"));
        setIsSubscript(selection.hasFormat("subscript"));
        setIsSuperscript(selection.hasFormat("superscript"));

        // Check for link
        const node = selection.anchor.getNode();
        const parent = node.getParent();
        setIsLink($isLinkNode(parent) || $isLinkNode(node));
      }
    });
  }, [editor]);

  // Listen for selection changes
  useEffect(() => {
    return editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        updateToolbar();
        return false;
      },
      COMMAND_PRIORITY_CRITICAL,
    );
  }, [editor, updateToolbar]);

  // Also update on initial render
  useEffect(() => {
    updateToolbar();
  }, [updateToolbar]);

  const formatHeading = useCallback(
    (headingSize: HeadingTagType) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createHeadingNode(headingSize));
        }
      });
    },
    [editor],
  );

  const formatParagraph = useCallback(() => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        $setBlocksType(selection, () => $createParagraphNode());
      }
    });
  }, [editor]);

  const formatQuote = useCallback(() => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        $setBlocksType(selection, () => $createQuoteNode());
      }
    });
  }, [editor]);

  const formatText = useCallback(
    (
      format:
        | "bold"
        | "italic"
        | "underline"
        | "strikethrough"
        | "code"
        | "subscript"
        | "superscript",
    ) => {
      editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
    },
    [editor],
  );

  const insertList = useCallback(
    (type: "bullet" | "number") => {
      if (type === "bullet") {
        editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      } else {
        editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
      }
    },
    [editor],
  );

  const insertHorizontalRule = useCallback(() => {
    editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined);
  }, [editor]);

  const insertLink = useCallback(() => {
    // Insert a link with placeholder URL - the floating editor will appear for editing
    editor.dispatchCommand(TOGGLE_LINK_COMMAND, "https://");
  }, [editor]);

  return (
    <>
      <div className="flex items-center gap-1 p-1 border-b border-border bg-muted/30 flex-wrap overflow-x-auto">
        {/* Block Format Dropdown */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 px-2"
                      aria-label="Block format"
                    >
                      <IconParagraph />
                      <span className="text-xs">Paragraph</span>
                      <IconChevronDown />
                    </Button>
                  }
                />
              }
            />
            <TooltipContent>Block Format</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="start" className="min-w-[180px]">
            <DropdownMenuItem onClick={formatParagraph} className="gap-2">
              <IconParagraph />
              <span>Paragraph</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => formatHeading("h1")}
              className="gap-2"
            >
              <IconH1 />
              <span>Heading 1</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => formatHeading("h2")}
              className="gap-2"
            >
              <IconH2 />
              <span>Heading 2</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => formatHeading("h3")}
              className="gap-2"
            >
              <IconH3 />
              <span>Heading 3</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => formatHeading("h4")}
              className="gap-2"
            >
              <IconH4 />
              <span>Heading 4</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => formatHeading("h5")}
              className="gap-2"
            >
              <IconH5 />
              <span>Heading 5</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => formatHeading("h6")}
              className="gap-2"
            >
              <IconH6 />
              <span>Heading 6</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => insertList("number")}
              className="gap-2"
            >
              <IconNumberedList />
              <span>Numbered List</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => insertList("bullet")}
              className="gap-2"
            >
              <IconBulletList />
              <span>Bulleted List</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={formatQuote} className="gap-2">
              <IconQuote />
              <span>Quote</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Lists */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertList("number")}
                  aria-label="Numbered List"
                >
                  <IconNumberedList />
                </Button>
              }
            />
            <TooltipContent>Numbered List</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertList("bullet")}
                  aria-label="Bulleted List"
                >
                  <IconBulletList />
                </Button>
              }
            />
            <TooltipContent>Bulleted List</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Text Formatting */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isBold ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("bold")}
                  aria-label="Bold"
                  aria-pressed={isBold}
                >
                  <IconBold />
                </Button>
              }
            />
            <TooltipContent>Bold (Ctrl+B)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isItalic ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("italic")}
                  aria-label="Italic"
                  aria-pressed={isItalic}
                >
                  <IconItalic />
                </Button>
              }
            />
            <TooltipContent>Italic (Ctrl+I)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isUnderline ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("underline")}
                  aria-label="Underline"
                  aria-pressed={isUnderline}
                >
                  <IconUnderline />
                </Button>
              }
            />
            <TooltipContent>Underline (Ctrl+U)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isStrikethrough ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("strikethrough")}
                  aria-label="Strikethrough"
                  aria-pressed={isStrikethrough}
                >
                  <IconStrikethrough />
                </Button>
              }
            />
            <TooltipContent>Strikethrough</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Link & Code */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isLink ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={insertLink}
                  aria-label="Insert Link"
                  aria-pressed={isLink}
                >
                  <IconLink />
                </Button>
              }
            />
            <TooltipContent>Insert Link</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isCode ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("code")}
                  aria-label="Code"
                  aria-pressed={isCode}
                >
                  <IconCode />
                </Button>
              }
            />
            <TooltipContent>Inline Code</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Super/Subscript */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isSuperscript ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("superscript")}
                  aria-label="Superscript"
                  aria-pressed={isSuperscript}
                >
                  <IconSuperscript />
                </Button>
              }
            />
            <TooltipContent>Superscript</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isSubscript ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={() => formatText("subscript")}
                  aria-label="Subscript"
                  aria-pressed={isSubscript}
                >
                  <IconSubscript />
                </Button>
              }
            />
            <TooltipContent>Subscript</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Insert Elements */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={insertHorizontalRule}
                  aria-label="Horizontal Rule"
                >
                  <IconHorizontalRule />
                </Button>
              }
            />
            <TooltipContent>Horizontal Rule</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={openTableDialog}
                  aria-label="Insert Table"
                >
                  <IconTable />
                </Button>
              }
            />
            <TooltipContent>Insert Table</TooltipContent>
          </Tooltip>
        </div>

        {/* Settings (injected) */}
        <div className="ml-auto">{children}</div>
      </div>

      {/* Dialogs */}
      <TableDialog
        isOpen={isTableDialogOpen}
        onClose={closeTableDialog}
        onInsert={insertTable}
      />
    </>
  );
}
