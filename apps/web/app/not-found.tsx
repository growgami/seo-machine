import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function RootNotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-center px-6 bg-[var(--surface-0)]">
      <div className="text-[72px] font-bold text-[var(--studio-text-3)] leading-none mb-4 tracking-tight">
        404
      </div>
      <h1 className="text-xl font-semibold text-[var(--studio-text-1)] mb-2">
        Page not found
      </h1>
      <p className="text-sm text-[var(--studio-text-2)] mb-8 max-w-sm">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <Button render={<Link href="/" />}>Back to Dashboard</Button>
    </div>
  );
}
