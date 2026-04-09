"use client";

import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";

const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames || []), "highlight"],
  attributes: {
    ...defaultSchema.attributes,
    highlight: ["data-fact-id", "data-status"],
  },
};

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { articleComponents } from "@/components/ui/markdown";
import { HighlightMark } from "./HighlightMark";
import { HighlightPreviewCard } from "./HighlightPreviewCard";
import { injectHighlights } from "./highlightUtils";
import type { FactVerification } from "./VerdictCard";
import type { FactStatus } from "./VerdictFilter";

interface HighlightedMarkdownProps {
  content: string;
  verifications: FactVerification[];
  className?: string;
}

/**
 * Markdown renderer with highlight injection.
 * Processes content to add highlight markers and renders with custom highlight component.
 */
export function HighlightedMarkdown({
  content,
  verifications,
  className,
}: HighlightedMarkdownProps) {
  // Extract highlights from verifications
  const highlights = useMemo(() => {
    return verifications
      .filter((v) => v.fact.sourceSpan) // Only facts with sourceSpan
      .map((v) => ({
        factId: v.fact.id,
        sourceSpan: v.fact.sourceSpan as string,
        status: v.status,
      }));
  }, [verifications]);

  // Inject highlights into markdown
  const processedContent = useMemo(() => {
    return injectHighlights(content, highlights);
  }, [content, highlights]);

  // Create components object with highlight handler
  const components = useMemo(() => {
    return {
      ...articleComponents,

      // Handle highlight elements injected by injectHighlights
      highlight: ({
        children,
        ...props
      }: {
        children?: React.ReactNode;
        [key: string]: unknown;
      }) => {
        const factId = props["data-fact-id"] as string;
        const status = props["data-status"] as FactStatus;
        const verification = verifications.find((v) => v.fact.id === factId);

        if (!verification) return <>{children}</>;

        return (
          <Tooltip>
            <TooltipTrigger
              render={
                <HighlightMark factId={factId} status={status}>
                  {children}
                </HighlightMark>
              }
            />
            <TooltipContent
              side="top"
              className="p-0 bg-transparent border-0 shadow-none"
            >
              <HighlightPreviewCard verification={verification} />
            </TooltipContent>
          </Tooltip>
        );
      },
    };
  }, [verifications]);

  return (
    <div
      className={cn(
        "prose prose-sm dark:prose-invert max-w-none wrap-anywhere",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        components={components}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
}
