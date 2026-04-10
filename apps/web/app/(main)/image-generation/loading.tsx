import { CardGridSkeleton } from "@/components/ui/card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function ImageGenerationLoading() {
  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>
      <CardGridSkeleton count={6} />
    </div>
  );
}
