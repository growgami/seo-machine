import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

export function LoadingSkeleton() {
  return (
    <div className="min-h-screen">
      <div className="max-w-desktop mx-auto py-6 px-4 sm:px-6 lg:px-8">
        {/* Header skeleton */}
        <div className="py-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-8 w-16 bg-muted animate-pulse rounded" />
              <div className="h-6 w-48 bg-muted animate-pulse rounded" />
              <div className="h-6 w-24 bg-muted animate-pulse rounded-full" />
            </div>
          </div>
        </div>
        {/* Tabs skeleton */}
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="lg:w-48 flex lg:flex-col gap-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-9 bg-muted animate-pulse rounded-md" />
            ))}
          </div>
          <div className="flex-1">
            <Card className="p-8">
              <div className="flex items-center justify-center">
                <Spinner className="w-8 h-8" />
                <span className="ml-2 text-muted-foreground">
                  Loading workflow...
                </span>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
