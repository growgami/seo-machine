import { notFound } from "next/navigation";

import { StudioLayout } from "@/components/article-studio/StudioLayout";

export default async function ArticleGenerationDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;

  if (!resolvedParams || !resolvedParams.id) {
    notFound();
  }

  return <StudioLayout workflowId={resolvedParams.id} />;
}
