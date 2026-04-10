import type { ArticleGeneration } from "@/db/schema";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "@/lib/utils/date";

interface ArticleGenerationCardProps {
  task: ArticleGeneration;
  onArchive?: (id: string) => void;
}

const statusClasses: Record<string, string> = {
  "not-started": "bg-[var(--surface-2)] text-[var(--studio-text-3)]",
  pending: "bg-[var(--studio-warning-bg)] text-[var(--studio-warning)]",
  running: "bg-[var(--studio-accent-bg)] text-[var(--studio-accent)]",
  complete: "bg-[var(--studio-success-bg)] text-[var(--studio-success)]",
  error: "bg-[var(--studio-error-bg)] text-[var(--studio-error)]",
};

export function ArticleGenerationCard({
  task,
  onArchive,
}: ArticleGenerationCardProps) {
  const handleArchive = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (
      onArchive &&
      window.confirm("Are you sure you want to archive this workflow?")
    ) {
      onArchive(task.id);
    }
  };

  return (
    <div className="hover-card bg-[var(--surface-1)] border border-[var(--studio-border)] rounded-xl group">
      <Link href={`/article-generation/${task.id}`} className="block p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClasses[task.status] ?? statusClasses.pending}`}
          >
            {task.status}
          </span>
          {onArchive && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleArchive}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-[var(--studio-text-3)] hover:text-[var(--studio-error)] hover:bg-[var(--studio-error-bg)] -mt-1 -mr-1 h-7"
            >
              Archive
            </Button>
          )}
        </div>
        <h3 className="font-medium text-[var(--studio-text-1)] text-sm line-clamp-2 mb-3">
          {task.title}
        </h3>
        <div className="flex items-center gap-3 text-xs text-[var(--studio-text-3)]">
          <span>
            Created{" "}
            {formatDistanceToNow(new Date(task.createdAt), {
              addSuffix: true,
            })}
          </span>
          {task.updatedAt !== task.createdAt && (
            <span>
              Updated{" "}
              {formatDistanceToNow(new Date(task.updatedAt), {
                addSuffix: true,
              })}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
