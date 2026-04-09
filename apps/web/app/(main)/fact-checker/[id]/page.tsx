import { notFound } from "next/navigation";

import { FactCheckDetailPage } from "@/components/fact-checker-page/FactCheckDetailPage";

export default async function FactCheckDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  return <FactCheckDetailPage runId={id} />;
}
