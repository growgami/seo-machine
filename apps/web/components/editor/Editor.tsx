"use client";

import type { LintConfig, LintIssue, LintRule } from "./linting/types";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { TabIndentationPlugin } from "@lexical/react/LexicalTabIndentationPlugin";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import {
  $createRangeSelection,
  $getNodeByKey,
  $isElementNode,
  $isTextNode,
  $setSelection,
  type EditorState,
  type LexicalEditor,
  ParagraphNode,
  TextNode,
} from "lexical";
import { useCallback, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { EditorToolbar } from "./EditorToolbar";
import { useLintConfigStorage } from "./hooks/useLintConfigStorage";
import { LintPanel } from "./LintPanel";
import { LintSettingsDialog } from "./LintSettingsDialog";
import { LintingPlugin } from "./linting/LintingPlugin";
import { builtInRules } from "./linting/rules";
import { FloatingLinkEditorPlugin, TableActionMenuPlugin } from "./plugins";

interface EditorProps {
  /** Initial content as markdown, plain text, or Lexical JSON */
  initialContent?: string | object;
  /** Whether initial content is JSON format */
  isInitialContentJSON?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Custom lint rules to add */
  customRules?: LintRule[];
  /** Lint configuration */
  lintConfig?: Partial<LintConfig>;
  /** Whether to show the lint panel */
  showLintPanel?: boolean;
  /** Callback when content changes */
  onChange?: (text: string, editorState: EditorState) => void;
  /** Callback when lint issues change */
  onLintIssuesChange?: (issues: LintIssue[]) => void;
  /** Additional class name for the container */
  className?: string;
}

const theme = {
  paragraph: "mb-2",
  heading: {
    h1: "text-3xl font-bold mb-4",
    h2: "text-2xl font-bold mb-3",
    h3: "text-xl font-bold mb-2",
  },
  text: {
    bold: "font-bold",
    italic: "italic",
    underline: "underline",
    strikethrough: "line-through",
    code: "font-mono bg-muted px-1 py-0.5 rounded text-sm",
    subscript: "text-[0.8em] align-sub",
    superscript: "text-[0.8em] align-super",
  },
  list: {
    ul: "list-disc list-inside mb-2",
    ol: "list-decimal list-inside mb-2",
    listitem: "mb-1",
  },
  link: "text-primary underline cursor-pointer hover:text-primary/80",
  quote:
    "border-l-4 border-muted-foreground/30 pl-4 italic text-muted-foreground my-4",
  table: "border-collapse border border-border w-full my-4",
  tableCell: "border border-border p-2 min-w-[75px]",
  tableCellHeader:
    "border border-border p-2 min-w-[75px] bg-muted font-semibold",
  hr: "border-t border-border my-4",
};

function onError(error: Error) {
  console.error("Editor error:", error);
}

export function Editor({
  initialContent,
  isInitialContentJSON = false,
  placeholder = "Start typing or paste your article...",
  customRules = [],
  lintConfig,
  showLintPanel = true,
  onChange,
  onLintIssuesChange,
  className,
}: EditorProps) {
  const [lintIssues, setLintIssues] = useState<LintIssue[]>([]);
  const [internalLintConfig, setInternalLintConfig] =
    useLintConfigStorage(lintConfig);
  const [editorContainer, setEditorContainer] = useState<HTMLDivElement | null>(
    null,
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Merge all rules (built-in + custom)
  const allRules = [...builtInRules, ...customRules];

  // Validate nodes to ensure they're all defined
  const validNodes = [
    HeadingNode,
    QuoteNode,
    ListNode,
    ListItemNode,
    LinkNode,
    AutoLinkNode,
    TableNode,
    TableCellNode,
    TableRowNode,
    HorizontalRuleNode,
    ParagraphNode,
    TextNode,
  ].filter(Boolean);

  const getValidEditorState = () => {
    if (!initialContent || !isInitialContentJSON) return undefined;

    try {
      const content =
        typeof initialContent === "string"
          ? JSON.parse(initialContent)
          : initialContent;

      // Check if content has a root node
      if (content && typeof content === "object" && "root" in content) {
        return JSON.stringify(content);
      }

      console.warn(
        "Invalid initial content: missing root node. Falling back to empty state.",
        content,
      );
      return undefined;
    } catch (e) {
      console.error("Failed to parse initial content:", e);
      return undefined;
    }
  };

  const initialConfig = {
    namespace: "ArticleEditor",
    theme,
    onError,
    editorState: getValidEditorState(),
    nodes: validNodes,
    // Ensure all required LexicalComposer props are present
    editable: true,
  };

  const handleLintIssuesChange = useCallback(
    (issues: LintIssue[]) => {
      setLintIssues(issues);
      onLintIssuesChange?.(issues);
    },
    [onLintIssuesChange],
  );

  const editorRef = useRef<LexicalEditor | null>(null);

  const handleEditorChange = useCallback(
    (editorState: EditorState, editor: LexicalEditor) => {
      editorRef.current = editor;
      editorState.read(() => {
        const text = editor.getRootElement()?.textContent ?? "";
        onChange?.(text, editorState);
      });
    },
    [onChange, editorRef],
  );

  const handleIssueClick = useCallback((issue: LintIssue) => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.update(() => {
      const node = $getNodeByKey(issue.nodeKey);
      if (node && $isTextNode(node)) {
        // Select the specific range of text
        const selection = $createRangeSelection();
        selection.anchor.set(node.getKey(), issue.startOffset, "text");
        selection.focus.set(node.getKey(), issue.endOffset, "text");
        $setSelection(selection);
      }
    });

    // Scroll after a short delay to ensure DOM is updated
    setTimeout(() => {
      const element = editor.getElementByKey(issue.nodeKey);
      if (element && scrollContainerRef.current) {
        const elementRect = element.getBoundingClientRect();
        const containerRect =
          scrollContainerRef.current.getBoundingClientRect();

        // Calculate the scroll position to center the element
        const scrollTop =
          elementRect.top -
          containerRect.top +
          scrollContainerRef.current.scrollTop -
          containerRect.height / 2 +
          elementRect.height / 2;

        scrollContainerRef.current.scrollTo({
          top: Math.max(0, scrollTop),
          behavior: "smooth",
        });
      }
      editor.focus();
    }, 50);
  }, []);

  const handleFormat = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.update(() => {
      // Get formattable issues - we need to process them in reverse order by startOffset
      // to avoid offset shifting issues
      const formattableIssues = lintIssues
        .filter((issue) => {
          const rule = allRules.find((r) => r.id === issue.ruleId);
          const isEnabled =
            internalLintConfig.enabledRules[issue.ruleId] ??
            rule?.defaultEnabled ??
            true;
          // Check issue-level canFormat OR rule-level canFormat with format function
          return (
            (issue.canFormat || (rule?.canFormat && rule?.format)) && isEnabled
          );
        })
        .sort((a, b) => {
          // Sort by nodeKey first, then by startOffset in REVERSE order (highest first)
          // This ensures we process from end to beginning, so offset changes don't affect earlier positions
          if (a.nodeKey !== b.nodeKey) {
            return a.nodeKey.localeCompare(b.nodeKey);
          }
          return b.startOffset - a.startOffset;
        });

      if (formattableIssues.length === 0) return;

      // Handle no-bold-text issues separately (requires Lexical format manipulation)
      const noBoldIssues = formattableIssues.filter(
        (i) => i.ruleId === "no-bold-text",
      );
      const textFormatIssues = formattableIssues.filter(
        (i) => i.ruleId !== "no-bold-text",
      );

      // Process no-bold-text issues by removing bold format from text nodes
      for (const issue of noBoldIssues) {
        const node = $getNodeByKey(issue.nodeKey);
        if (!node || !$isElementNode(node)) continue;

        // Find bold text nodes within the paragraph
        const children = node.getChildren();
        for (const child of children) {
          if ($isTextNode(child) && child.hasFormat("bold")) {
            // Remove bold format by toggling it off
            child.toggleFormat("bold");
          }
        }
      }

      // Group text-based issues by nodeKey to process each node once
      const issuesByNode = new Map<string, LintIssue[]>();
      for (const issue of textFormatIssues) {
        if (!issuesByNode.has(issue.nodeKey)) {
          issuesByNode.set(issue.nodeKey, []);
        }
        issuesByNode.get(issue.nodeKey)?.push(issue);
      }

      // Process each node for text-based formatting
      for (const [nodeKey, nodeIssues] of issuesByNode) {
        const node = $getNodeByKey(nodeKey);
        if (!node) continue;

        // Get all text nodes that are descendants of this node
        const textNodes: TextNode[] = [];
        if ($isTextNode(node)) {
          textNodes.push(node);
        } else if ($isElementNode(node)) {
          // It's a ParagraphNode or similar ElementNode - get its children
          const children = node.getChildren();
          for (const child of children) {
            if ($isTextNode(child)) {
              textNodes.push(child);
            }
          }
        }

        if (textNodes.length === 0) continue;

        // For simplicity, if there's only one text node, process it directly
        // For multiple text nodes, we'll need to track offsets across them
        if (textNodes.length === 1) {
          const textNode = textNodes[0];
          const originalText = textNode.getTextContent();
          let text = originalText;

          // Sort issues by startOffset in REVERSE order (highest first)
          const sortedIssues = [...nodeIssues].sort(
            (a, b) => b.startOffset - a.startOffset,
          );

          for (const issue of sortedIssues) {
            const rule = allRules.find((r) => r.id === issue.ruleId);
            if (rule?.format) {
              text = rule.format(text, issue);
            }
          }

          if (text !== originalText) {
            textNode.setTextContent(text);
          }
        } else {
          // Multiple text nodes or nested elements - use the full text content
          // Get the full text content of the paragraph (includes all nested text)
          const fullText = node.getTextContent();
          let modifiedText = fullText;

          // Sort issues by startOffset in REVERSE order
          const sortedIssues = [...nodeIssues].sort(
            (a, b) => b.startOffset - a.startOffset,
          );

          for (const issue of sortedIssues) {
            const rule = allRules.find((r) => r.id === issue.ruleId);
            if (rule?.format) {
              modifiedText = rule.format(modifiedText, issue);
            }
          }

          // If text changed, replace ALL children with a single text node
          if (modifiedText !== fullText && $isElementNode(node)) {
            // Clear all existing children
            node.clear();
            // Create a new text node with the formatted content
            const newTextNode = new TextNode(modifiedText);
            node.append(newTextNode);
          }
        }
      }
    });
  }, [lintIssues, allRules, internalLintConfig.enabledRules]);

  return (
    <div className={cn("flex gap-4 max-h-screen", className)}>
      <LexicalComposer initialConfig={initialConfig}>
        <div className="flex-1 flex flex-col border border-border rounded-lg overflow-hidden bg-background ">
          <EditorToolbar>
            <LintSettingsDialog
              rules={allRules}
              config={internalLintConfig}
              onConfigChange={setInternalLintConfig}
            />
          </EditorToolbar>
          <div
            className="relative flex-1 overflow-y-auto"
            ref={(el) => {
              setEditorContainer(el);
              scrollContainerRef.current = el;
            }}
          >
            <RichTextPlugin
              contentEditable={
                <ContentEditable
                  className="min-h-[400px] p-4 outline-none focus:outline-none prose prose-sm max-w-none dark:prose-invert"
                  aria-placeholder={placeholder}
                  placeholder={
                    <div className="absolute top-4 left-4 text-muted-foreground pointer-events-none">
                      {placeholder}
                    </div>
                  }
                />
              }
              placeholder={null}
              ErrorBoundary={LexicalErrorBoundary}
            />
            <HistoryPlugin />
            <ListPlugin />
            <LinkPlugin />
            <FloatingLinkEditorPlugin />
            <TablePlugin />
            <TableActionMenuPlugin anchorElem={editorContainer} />
            <HorizontalRulePlugin />
            <TabIndentationPlugin />
            <OnChangePlugin onChange={handleEditorChange} />
            <LintingPlugin
              customRules={customRules}
              config={internalLintConfig}
              onIssuesChange={handleLintIssuesChange}
            />
          </div>
        </div>
      </LexicalComposer>

      {showLintPanel && (
        <div className="w-72 max-h-[calc(100vh-4rem)] border border-border rounded-lg overflow-hidden bg-background">
          <LintPanel
            issues={lintIssues}
            rules={allRules}
            enabledRules={internalLintConfig.enabledRules}
            onIssueClick={handleIssueClick}
            onFormat={handleFormat}
          />
        </div>
      )}
    </div>
  );
}
