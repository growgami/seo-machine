"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { PageTransition } from "@/components/ui/page-transition";
import { Spinner } from "@/components/ui/spinner";
import { StaggerItem, StaggerList } from "@/components/ui/stagger-list";
import { useAuth } from "@/lib/auth/hooks";

import { getUserFactCheckRuns } from "../../app/(main)/fact-checker/_actions";
import { FactCheckInput } from "./FactCheckInput";
import { FactCheckRunCard } from "./FactCheckRunCard";

export function FactCheckListPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [showInput, setShowInput] = useState(false);

  const {
    data: runs,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["fact-check-runs", user?.id],
    queryFn: () => getUserFactCheckRuns(user?.id ?? ""),
    enabled: !!user?.id,
  });

  const handleRunCreated = (run: { id: string }) => {
    setShowInput(false);
    router.push(`/fact-checker/${run.id}`);
  };

  const handleRunDeleted = (id: string) => {
    queryClient.setQueryData(
      ["fact-check-runs", user?.id],
      (old: typeof runs) => old?.filter((r) => r.id !== id),
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
          <div className="flex items-center justify-center py-16">
            <Spinner className="w-8 h-8" />
            <span className="ml-2 text-[var(--studio-text-2)]">
              Loading fact checks...
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen">
        <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm text-[var(--studio-text-2)] mb-6">
              Failed to load fact checks. Please try again.
            </p>
            <Button onClick={() => refetch()} variant="outline">
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PageTransition>
      <div className="min-h-screen">
        <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-xl font-semibold text-[var(--studio-text-1)]">
                Fact Checker
              </h1>
              <p className="text-sm text-[var(--studio-text-2)] mt-1">
                Verify the accuracy of article claims with AI-powered fact
                checking.
              </p>
            </div>
            {!showInput && (
              <Button className="shrink-0" onClick={() => setShowInput(true)}>
                New Check
              </Button>
            )}
          </div>

          {showInput && user && (
            <Card className="p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[var(--studio-text-1)]">
                  New Fact Check
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowInput(false)}
                >
                  Cancel
                </Button>
              </div>
              <FactCheckInput onSubmit={handleRunCreated} userId={user.id} />
            </Card>
          )}

          {!runs || runs.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <svg
                    className="size-12 text-[var(--studio-text-3)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </EmptyMedia>
                <EmptyTitle className="text-lg font-medium text-[var(--studio-text-1)] mb-2">
                  No fact checks yet
                </EmptyTitle>
                <EmptyDescription className="text-sm text-[var(--studio-text-2)] mb-6 max-w-sm">
                  Start your first check to verify article claims.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => setShowInput(true)}>New Check</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <StaggerList className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {runs.map((run) => (
                <StaggerItem key={run.id}>
                  <FactCheckRunCard
                    run={run}
                    userId={user?.id ?? ""}
                    onDeleted={handleRunDeleted}
                  />
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
