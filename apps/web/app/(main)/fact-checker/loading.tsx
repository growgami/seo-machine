import { CardGridSkeleton } from "@/components/ui/card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function FactCheckerLoading() {
  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <CardGridSkeleton count={6} />
    </div>
  );
}
