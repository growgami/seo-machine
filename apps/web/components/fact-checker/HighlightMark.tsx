"use client";

import { AlertTriangle, Check, CheckCheck, HelpCircle, X } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  useHighlightRefContext,
  useHighlightStore,
} from "./useHighlightNavigation";
import type { FactStatus } from "./VerdictFilter";

/**
 * Mapping of verdict status to Tailwind styling classes.
 * Underline in verdict color + subtle background tint.
 */
const highlightStyles: Record<FactStatus, string> = {
  True: "underline decoration-green-500 decoration-2 bg-green-500/10 hover:bg-green-500/20",
  "Mostly True":
    "underline decoration-blue-500 decoration-2 bg-blue-500/10 hover:bg-blue-500/20",
  Misleading:
    "underline decoration-yellow-500 decoration-2 bg-yellow-500/10 hover:bg-yellow-500/20",
  False:
    "underline decoration-red-500 decoration-2 bg-red-500/10 hover:bg-red-500/20",
  Unverifiable:
    "underline decoration-gray-500 decoration-2 bg-gray-500/10 hover:bg-gray-500/20",
};

/**
 * Mapping of verdict status to icon colors.
 */
const iconColors: Record<FactStatus, string> = {
  True: "text-green-600 dark:text-green-400",
  "Mostly True": "text-blue-600 dark:text-blue-400",
  Misleading: "text-yellow-600 dark:text-yellow-400",
  False: "text-red-600 dark:text-red-400",
  Unverifiable: "text-gray-600 dark:text-gray-400",
};

/**
 * Get the appropriate icon component for a verdict status.
 */
function StatusIcon({
  status,
  className,
}: {
  status: FactStatus;
  className?: string;
}) {
  const iconClass = cn("w-3.5 h-3.5", iconColors[status], className);

  switch (status) {
    case "True":
      return <Check className={iconClass} />;
    case "Mostly True":
      return <CheckCheck className={iconClass} />;
    case "Misleading":
      return <AlertTriangle className={iconClass} />;
    case "False":
      return <X className={iconClass} />;
    case "Unverifiable":
      return <HelpCircle className={iconClass} />;
  }
}

interface HighlightMarkProps {
  factId: string;
  status: FactStatus;
  children: React.ReactNode;
}

/**
 * Styled highlight span with icon and click handler.
 * Renders the actual highlight that users see in the article text.
 * Registers itself with the highlight refs context for scroll targeting.
 */
export function HighlightMark({
  factId,
  status,
  children,
}: HighlightMarkProps) {
  const activeFactId = useHighlightStore((state) => state.activeFactId);
  const setActiveFactId = useHighlightStore((state) => state.setActiveFactId);
  const setRef = useHighlightRefContext();

  const isActive = activeFactId === factId;

  const handleClick = () => {
    setActiveFactId(factId);
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: inline text highlight, button would break text flow
    <span
      ref={setRef(factId)}
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          handleClick();
        }
      }}
      className={cn(
        "cursor-pointer rounded-sm transition-all",
        highlightStyles[status],
        isActive && "ring-2 ring-offset-1 ring-current",
      )}
    >
      {children}
      <span className="inline-flex items-center ml-0.5">
        <StatusIcon status={status} />
      </span>
    </span>
  );
}
