"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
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
        <div className="max-w-desktop mx-auto py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <Spinner className="w-8 h-8" />
              <span className="ml-2 text-muted-foreground">
                Loading fact checks...
              </span>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen">
        <div className="max-w-desktop mx-auto py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="flex flex-col items-center justify-center gap-4">
              <p className="text-muted-foreground">
                Failed to load fact checks.
              </p>
              <Button onClick={() => refetch()} variant="outline">
                Retry
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-desktop py-6 sm:px-6 lg:px-8">
        <div className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Fact Checker</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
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
        </div>

        {showInput && user && (
          <Card className="p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">New Fact Check</h3>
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
          <Card className="p-4">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <svg
                    className="w-8 h-8"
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
                <EmptyTitle>No fact checks yet</EmptyTitle>
                <EmptyDescription>
                  Start your first check to verify article claims!
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => setShowInput(true)}>New Check</Button>
              </EmptyContent>
            </Empty>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {runs.map((run) => (
              <FactCheckRunCard
                key={run.id}
                run={run}
                userId={user?.id ?? ""}
                onDeleted={handleRunDeleted}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
