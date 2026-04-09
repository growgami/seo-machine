"use client";

import { Delete02Icon, RepeatIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDistanceToNow } from "@/lib/utils/date";

import {
  deleteFactCheckRun,
  updateFactCheckRunStatus,
} from "../../app/(main)/fact-checker/_actions";

interface FactCheckRunCardProps {
  run: {
    id: string;
    title: string;
    status: string;
    totalFacts: number | null;
    verifiedFacts: number | null;
    createdAt: Date;
    updatedAt: Date;
  };
  userId: string;
  onDeleted: (id: string) => void;
}

const statusColors: Record<string, string> = {
  pending: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  extracting: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  verifying: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  complete: "bg-green-500/15 text-green-600 dark:text-green-400",
  error: "bg-red-500/15 text-red-600 dark:text-red-400",
};

export function FactCheckRunCard({
  run,
  userId,
  onDeleted,
}: FactCheckRunCardProps) {
  const router = useRouter();

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!confirm("Are you sure you want to delete this fact check run?")) {
      return;
    }

    try {
      await deleteFactCheckRun(run.id, userId);
      onDeleted(run.id);
      toast.success("Fact check run deleted");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete run",
      );
    }
  };

  const handleRetry = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      await updateFactCheckRunStatus(run.id, userId, "pending");
      router.push(`/fact-checker/${run.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to retry run",
      );
    }
  };

  const statusLabel =
    run.status === "verifying" &&
    run.totalFacts !== null &&
    run.verifiedFacts !== null
      ? `Verifying ${run.verifiedFacts}/${run.totalFacts} facts`
      : run.status;

  return (
    <Card className="group hover:shadow-md transition-shadow duration-200">
      <Link href={`/fact-checker/${run.id}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-lg line-clamp-1 hover:text-primary transition-colors">
                {run.title}
              </h3>
              <span
                className={`px-2 py-0.5 text-xs font-medium rounded-full whitespace-nowrap ${statusColors[run.status] ?? statusColors.pending}`}
              >
                {statusLabel}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {run.status === "error" && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleRetry}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                >
                  <HugeiconsIcon icon={RepeatIcon} className="w-4 h-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleDelete}
                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <HugeiconsIcon icon={Delete02Icon} className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div>
              Created{" "}
              {formatDistanceToNow(new Date(run.createdAt), {
                addSuffix: true,
              })}
            </div>
          </div>
        </CardContent>
      </Link>
    </Card>
  );
}
