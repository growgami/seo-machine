import type { Article } from "@/db/schema";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
    <Card className="group hover:shadow-md transition-shadow duration-200">
      <Link href={`/article-review/${article.id}-${article.slug}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <h3 className="font-semibold text-lg line-clamp-2 hover:text-primary transition-colors">
              {article.title}
            </h3>
            {onDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex-shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                Delete
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div>
              Created{" "}
              {formatDistanceToNow(new Date(article.createdAt), {
                addSuffix: true,
              })}
            </div>
            {article.updatedAt !== article.createdAt && (
              <div>
                Updated{" "}
                {formatDistanceToNow(new Date(article.updatedAt), {
                  addSuffix: true,
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Link>
    </Card>
  );
}
