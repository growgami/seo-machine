"use client";

import { Delete02Icon, RepeatIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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

const statusClasses: Record<string, string> = {
  pending: "bg-[var(--surface-2)] text-[var(--studio-text-3)]",
  extracting: "bg-[var(--studio-accent-bg)] text-[var(--studio-accent)]",
  verifying: "bg-[var(--studio-warning-bg)] text-[var(--studio-warning)]",
  complete: "bg-[var(--studio-success-bg)] text-[var(--studio-success)]",
  error: "bg-[var(--studio-error-bg)] text-[var(--studio-error)]",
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
    <div className="hover-card bg-[var(--surface-1)] border border-[var(--studio-border)] rounded-xl group">
      <Link href={`/fact-checker/${run.id}`} className="block p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${statusClasses[run.status] ?? statusClasses.pending}`}
          >
            {statusLabel}
          </span>
          <div className="flex items-center gap-1 -mt-1 -mr-1">
            {run.status === "error" && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleRetry}
                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-[var(--studio-text-3)] hover:text-[var(--studio-accent)] hover:bg-[var(--studio-accent-bg)]"
              >
                <HugeiconsIcon icon={RepeatIcon} className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleDelete}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 flex-shrink-0 text-[var(--studio-text-3)] hover:text-[var(--studio-error)] hover:bg-[var(--studio-error-bg)]"
            >
              <HugeiconsIcon icon={Delete02Icon} className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <h3 className="font-medium text-[var(--studio-text-1)] text-sm line-clamp-1 mb-3">
          {run.title}
        </h3>
        <div className="flex items-center gap-3 text-xs text-[var(--studio-text-3)]">
          <span>
            Created{" "}
            {formatDistanceToNow(new Date(run.createdAt), {
              addSuffix: true,
            })}
          </span>
        </div>
      </Link>
    </div>
  );
}
