"use client";

import type { LexicalEditor } from "lexical";
import type { LintIssue, LintSeverity } from "./types";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

interface LintHighlightOverlayProps {
  issues: LintIssue[];
  editor: LexicalEditor;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  issue: LintIssue;
}

const severityStyles: Record<LintSeverity, string> = {
  error: "bg-destructive/10 border-b-2 border-destructive",
  warning: "bg-amber-500/10 border-b-2 border-amber-500",
  info: "bg-blue-500/10 border-b-2 border-blue-500",
};

const severityDotColors: Record<LintSeverity, string> = {
  error: "bg-destructive",
  warning: "bg-amber-500",
  info: "bg-blue-500",
};

const HOVER_DELAY_MS = 100;

export function LintHighlightOverlay({
  issues,
  editor,
}: LintHighlightOverlayProps) {
  const [highlights, setHighlights] = useState<HighlightRect[]>([]);
  const containerRef = useRef<HTMLElement | null>(null);
  const [renderKey, setRenderKey] = useState(0);

  // Hover tooltip state
  const [hoveredHighlight, setHoveredHighlight] =
    useState<HighlightRect | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const highlightsRef = useRef<HighlightRect[]>([]);
  const hoveredHighlightRef = useRef<HighlightRect | null>(null);

  // Keep refs in sync with state
  useEffect(() => {
    highlightsRef.current = highlights;
  }, [highlights]);
  useEffect(() => {
    hoveredHighlightRef.current = hoveredHighlight;
  }, [hoveredHighlight]);

  // Check if a point is inside a highlight rect
  const findHighlightAtPosition = useCallback(
    (x: number, y: number): HighlightRect | null => {
      const container = containerRef.current;
      if (!container) return null;

      const containerRect = container.getBoundingClientRect();
      const relativeX = x - containerRect.left + container.scrollLeft;
      const relativeY = y - containerRect.top + container.scrollTop;

      for (const highlight of highlightsRef.current) {
        if (
          relativeX >= highlight.left &&
          relativeX <= highlight.left + highlight.width &&
          relativeY >= highlight.top &&
          relativeY <= highlight.top + highlight.height
        ) {
          return highlight;
        }
      }
      return null;
    },
    [],
  );

  // Handle mouse movement on the editor
  useEffect(() => {
    const rootElement = editor.getRootElement();
    if (!rootElement) return;

    const handleMouseMove = (e: MouseEvent) => {
      const highlight = findHighlightAtPosition(e.clientX, e.clientY);

      if (highlight) {
        // If we're over a new highlight or not showing tooltip yet
        const current = hoveredHighlightRef.current;
        if (!current || highlight.issue.ruleId !== current.issue.ruleId) {
          // Clear any existing timer
          if (hoverTimerRef.current) {
            clearTimeout(hoverTimerRef.current);
          }

          // Set new timer to show tooltip after delay
          hoverTimerRef.current = setTimeout(() => {
            setHoveredHighlight(highlight);
            setTooltipPosition({ x: e.clientX, y: e.clientY });
          }, HOVER_DELAY_MS);
        }
      } else {
        // Not over any highlight, hide tooltip and clear timer
        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        setHoveredHighlight(null);
        setTooltipPosition(null);
      }
    };

    const handleMouseLeave = () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setHoveredHighlight(null);
      setTooltipPosition(null);
    };

    rootElement.addEventListener("mousemove", handleMouseMove);
    rootElement.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      rootElement.removeEventListener("mousemove", handleMouseMove);
      rootElement.removeEventListener("mouseleave", handleMouseLeave);
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, [editor, findHighlightAtPosition]);

  useEffect(() => {
    const rootElement = editor.getRootElement();
    if (!rootElement?.parentElement) return;

    // Set container element - find the scroll container
    const parent = rootElement.parentElement;
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }
    containerRef.current = parent;

    // Find the actual scroll container
    const scrollContainer =
      parent.closest("[class*='overflow-y-auto']") || parent;

    const calculateHighlights = () => {
      if (!rootElement) return;

      const newHighlights: HighlightRect[] = [];
      const parentRect = parent.getBoundingClientRect();

      // Process issues
      for (const issue of issues) {
        try {
          const element = editor.getElementByKey(issue.nodeKey);
          if (!element) continue;

          const textNodes = getTextNodesIn(element);
          if (textNodes.length === 0) continue;

          let currentOffset = 0;
          let startNode: Text | null = null;
          let endNode: Text | null = null;
          let startOffset = 0;
          let endOffset = 0;

          for (const textNode of textNodes) {
            const nodeLength = textNode.textContent?.length ?? 0;

            if (!startNode && currentOffset + nodeLength > issue.startOffset) {
              startNode = textNode;
              startOffset = issue.startOffset - currentOffset;
            }

            if (startNode && currentOffset + nodeLength >= issue.endOffset) {
              endNode = textNode;
              endOffset = issue.endOffset - currentOffset;
              break;
            }

            currentOffset += nodeLength;
          }

          if (!startNode || !endNode) continue;

          const range = document.createRange();
          range.setStart(
            startNode,
            Math.min(startOffset, startNode.textContent?.length ?? 0),
          );
          range.setEnd(
            endNode,
            Math.min(endOffset, endNode.textContent?.length ?? 0),
          );

          const rects = range.getClientRects();
          for (let i = 0; i < rects.length; i++) {
            const rect = rects[i];
            // Position relative to parent, accounting for scroll
            newHighlights.push({
              top: rect.top - parentRect.top + parent.scrollTop,
              left: rect.left - parentRect.left + parent.scrollLeft,
              width: rect.width,
              height: rect.height,
              issue,
            });
          }
        } catch {
          // Ignore errors
        }
      }

      setHighlights(newHighlights);
      setRenderKey((k) => k + 1); // Force re-render
    };

    // Calculate after a small delay to ensure DOM is ready
    const timerId = setTimeout(calculateHighlights, 50);

    // Recalculate on scroll and resize
    scrollContainer.addEventListener("scroll", calculateHighlights);
    window.addEventListener("resize", calculateHighlights);

    // Recalculate on editor updates
    const unregister = editor.registerUpdateListener(() => {
      requestAnimationFrame(calculateHighlights);
    });

    return () => {
      clearTimeout(timerId);
      scrollContainer.removeEventListener("scroll", calculateHighlights);
      window.removeEventListener("resize", calculateHighlights);
      unregister();
    };
  }, [issues, editor]);

  // Don't render if no container or no highlights
  if (!containerRef.current || highlights.length === 0) return null;

  return (
    <>
      {createPortal(
        <div
          key={renderKey}
          className="pointer-events-none absolute inset-0"
          style={{ zIndex: 10 }}
        >
          {highlights.map((highlight, index) => (
            <div
              key={`${highlight.issue.ruleId}-${index}`}
              className={cn(
                "absolute pointer-events-none rounded-sm",
                severityStyles[highlight.issue.severity],
              )}
              style={{
                top: highlight.top,
                left: highlight.left,
                width: highlight.width,
                height: highlight.height,
              }}
            />
          ))}
        </div>,
        containerRef.current,
      )}
      {/* Floating tooltip - rendered at mouse position */}
      {hoveredHighlight && tooltipPosition && (
        <div
          className="fixed z-50 animate-in fade-in-0 zoom-in-95 rounded-md px-3 py-2 bg-foreground text-background shadow-lg"
          style={{
            left: tooltipPosition.x + 8,
            top: tooltipPosition.y + 16,
            maxWidth: 280,
          }}
        >
          <div className="flex items-start gap-2">
            <span
              className={cn(
                "mt-1.5 size-2 rounded-full shrink-0",
                severityDotColors[hoveredHighlight.issue.severity],
              )}
            />
            <div>
              <p className="font-medium text-xs">
                {hoveredHighlight.issue.ruleName}
              </p>
              <p className="text-xs opacity-90">
                {hoveredHighlight.issue.message}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function getTextNodesIn(element: Element): Text[] {
  const textNodes: Text[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let currentNode = walker.nextNode();
  while (currentNode) {
    textNodes.push(currentNode as Text);
    currentNode = walker.nextNode();
  }
  return textNodes;
}
