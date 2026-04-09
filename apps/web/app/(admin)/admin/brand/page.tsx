import type { BrandConfig } from "@seo-machine/brand-config";

import { getBrandConfigAction } from "./_actions";
import { BrandConfigForm } from "./_components/BrandConfigForm";

export const dynamic = "force-dynamic";

export default async function BrandAdminPage() {
  let initial: BrandConfig | null = null;
  let loadError: string | null = null;
  try {
    initial = await getBrandConfigAction();
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Failed to load brand config";
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Brand Configuration
        </h1>
        <p className="text-muted-foreground mt-2">
          Customize the brand voice, editorial guidelines, schema.org metadata,
          and assessment rubric used by every workflow. Changes apply on the
          next workflow run after the backend refreshes its cache.
        </p>
      </div>

      {loadError ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-destructive">
          {loadError}
        </div>
      ) : (
        initial && <BrandConfigForm initial={initial} />
      )}
    </div>
  );
}
