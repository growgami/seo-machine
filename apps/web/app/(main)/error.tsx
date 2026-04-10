"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect } from "react";

export default function MainError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Main route render error", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
      <div className="w-14 h-14 rounded-2xl bg-[rgba(248,113,113,0.1)] flex items-center justify-center mb-6">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--studio-error)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h1 className="text-xl font-semibold text-[var(--studio-text-1)] mb-2">
        Something went wrong
      </h1>
      <p className="text-sm text-[var(--studio-text-2)] mb-2 max-w-md">
        We hit an unexpected issue while rendering this page.
      </p>
      {error.digest && (
        <p className="text-xs text-[var(--studio-text-3)] mb-6">
          Error digest: {error.digest}
        </p>
      )}
      <div className="flex gap-3 mt-4">
        <Button variant="outline" render={<Link href="/" />}>
          Back to Dashboard
        </Button>
        <Button onClick={() => reset()}>Try Again</Button>
      </div>
    </div>
  );
}
