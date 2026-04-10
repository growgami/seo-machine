import type { Article } from "@/db/schema";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "@/lib/utils/date";

interface ArticleCardProps {
  article: Article;
  onDelete?: (id: string) => void;
}

export function ArticleCard({ article, onDelete }: ArticleCardProps) {
  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (
      onDelete &&
      window.confirm("Are you sure you want to delete this article?")
    ) {
      onDelete(article.id);
    }
  };

  return (
    <div className="hover-card bg-[var(--surface-1)] border border-[var(--studio-border)] rounded-xl group">
      <Link
        href={`/article-review/${article.id}-${article.slug}`}
        className="block p-5"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--studio-success-bg)] text-[var(--studio-success)]">
            published
          </span>
          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-[var(--studio-text-3)] hover:text-[var(--studio-error)] hover:bg-[var(--studio-error-bg)] -mt-1 -mr-1 h-7"
            >
              Delete
            </Button>
          )}
        </div>
        <h3 className="font-medium text-[var(--studio-text-1)] text-sm line-clamp-2 mb-3">
          {article.title}
        </h3>
        <div className="flex items-center gap-3 text-xs text-[var(--studio-text-3)]">
          <span>
            Created{" "}
            {formatDistanceToNow(new Date(article.createdAt), {
              addSuffix: true,
            })}
          </span>
          {article.updatedAt !== article.createdAt && (
            <span>
              Updated{" "}
              {formatDistanceToNow(new Date(article.updatedAt), {
                addSuffix: true,
              })}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
