"use client";

import type { LintConfig, LintIssue, LintRule } from "./types";
import { $isListNode } from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isHeadingNode } from "@lexical/rich-text";
import { $getRoot, type LexicalNode } from "lexical";
import { useCallback, useEffect, useState } from "react";

import { LINTER_DEBOUNCE_TIME } from "./config";
import { LintHighlightOverlay } from "./LintHighlightOverlay";
import { builtInRules, createRuleRegistry, type RuleRegistry } from "./rules";

interface LintingPluginProps {
  /** Custom rules to add to the built-in rules */
  customRules?: LintRule[];
  /** Configuration for enabling/disabling rules */
  config?: Partial<LintConfig>;
  /** Callback when issues change */
  onIssuesChange?: (issues: LintIssue[]) => void;
  /** Debounce delay in ms (default: 300) */
  debounceMs?: number;
  /** Whether to show inline highlights */
  showInlineHighlights?: boolean;
}

export function LintingPlugin({
  customRules = [],
  config,
  onIssuesChange,
  debounceMs = LINTER_DEBOUNCE_TIME,
  showInlineHighlights = true,
}: LintingPluginProps) {
  const [editor] = useLexicalComposerContext();
  const [issues, setIssues] = useState<LintIssue[]>([]);
  const [registry] = useState<RuleRegistry>(() => {
    const reg = createRuleRegistry(builtInRules);
    for (const rule of customRules) {
      reg.register(rule);
    }
    return reg;
  });

  const runLinting = useCallback(() => {
    const foundIssues: LintIssue[] = [];

    editor.getEditorState().read(() => {
      const root = $getRoot();
      const children = root.getChildren();

      // Flatten nodes: ListNodes become their ListItemNode children
      // This ensures each list item gets its own nodeKey for correct highlighting
      const flattenNodes = (nodes: LexicalNode[]): LexicalNode[] => {
        const result: LexicalNode[] = [];
        for (const node of nodes) {
          if ($isListNode(node)) {
            // Add each list item as a separate node
            const listItems = node.getChildren();
            result.push(...listItems);
          } else {
            result.push(node);
          }
        }
        return result;
      };

      const flattenedNodes = flattenNodes(children);

      // Find the first heading to determine introduction section boundary
      let firstHeadingIndex = -1;
      for (let i = 0; i < flattenedNodes.length; i++) {
        if ($isHeadingNode(flattenedNodes[i])) {
          firstHeadingIndex = i;
          break;
        }
      }

      // Count paragraphs in introduction section (before first heading)
      const introEndIndex =
        firstHeadingIndex === -1 ? flattenedNodes.length : firstHeadingIndex;
      let introParagraphCount = 0;
      for (let i = 0; i < introEndIndex; i++) {
        if (!$isHeadingNode(flattenedNodes[i])) {
          introParagraphCount++;
        }
      }

      let paragraphIndex = 0;
      let introParagraphIndex = 0;

      for (const node of flattenedNodes) {
        const textContent = node.getTextContent();
        const isInIntro =
          firstHeadingIndex === -1 || paragraphIndex < firstHeadingIndex;
        const isHeading = $isHeadingNode(node);

        // Get all enabled rules
        const rules = registry.getAll().filter((rule) => {
          if (config?.enabledRules) {
            return config.enabledRules[rule.id] ?? rule.defaultEnabled;
          }
          return rule.defaultEnabled;
        });

        // Run each rule with enhanced context
        for (const rule of rules) {
          // Get rule options from config or use defaults
          const ruleOptions = {
            ...rule.options,
            ...config?.ruleOptions?.[rule.id],
          };

          const ruleIssues = rule.check(textContent, {
            fullText: root.getTextContent(),
            paragraphIndex,
            node,
            allNodes: flattenedNodes,
            isIntroductionSection: isInIntro && !isHeading,
            introductionParagraphIndex:
              isInIntro && !isHeading ? introParagraphIndex : -1,
            isLastIntroductionParagraph:
              isInIntro &&
              !isHeading &&
              introParagraphIndex === introParagraphCount - 1,
            options: ruleOptions,
          });
          foundIssues.push(...ruleIssues);
        }

        paragraphIndex++;
        if (isInIntro && !isHeading) {
          introParagraphIndex++;
        }
      }
    });

    setIssues(foundIssues);
    onIssuesChange?.(foundIssues);
  }, [editor, registry, config, onIssuesChange]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleRunLinting = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(runLinting, debounceMs);
    };

    // Listen for any editor state changes
    const unregisterUpdate = editor.registerUpdateListener(scheduleRunLinting);

    // Also listen for text content changes (catches paste more reliably)
    const unregisterTextContent =
      editor.registerTextContentListener(scheduleRunLinting);

    // Run initial linting
    runLinting();

    return () => {
      clearTimeout(timeoutId);
      unregisterUpdate();
      unregisterTextContent();
    };
  }, [editor, runLinting, debounceMs]);

  // Render highlight overlay
  if (!showInlineHighlights || issues.length === 0) {
    return null;
  }

  return <LintHighlightOverlay issues={issues} editor={editor} />;
}
