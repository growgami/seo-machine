import { notFound } from "next/navigation";

import { ImageGenerationDetailPage } from "@/components/image-generation";

export default async function ImageGenerationDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;

  if (!resolvedParams || !resolvedParams.id) {
    notFound();
  }

  return <ImageGenerationDetailPage taskId={resolvedParams.id} />;
}
