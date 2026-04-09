import type { ArticleGeneration } from "@/db/schema";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDistanceToNow } from "@/lib/utils/date";

interface ArticleGenerationCardProps {
  task: ArticleGeneration;
  onArchive?: (id: string) => void;
}

const statusColors: Record<string, string> = {
  "not-started": "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  pending: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  running: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  complete: "bg-green-500/15 text-green-600 dark:text-green-400",
  error: "bg-red-500/15 text-red-600 dark:text-red-400",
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
    <Card className="group hover:shadow-md transition-shadow duration-200">
      <Link href={`/article-generation/${task.id}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-lg line-clamp-2 hover:text-primary transition-colors">
                {task.title}
              </h3>
              <span
                className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusColors[task.status] ?? statusColors.pending}`}
              >
                {task.status}
              </span>
            </div>
            {onArchive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleArchive}
                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                Archive
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div>
              Created{" "}
              {formatDistanceToNow(new Date(task.createdAt), {
                addSuffix: true,
              })}
            </div>
            {task.updatedAt !== task.createdAt && (
              <div>
                Updated{" "}
                {formatDistanceToNow(new Date(task.updatedAt), {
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
