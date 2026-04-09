import { notFound } from "next/navigation";

import { ArticleReviewContainer } from "@/components/article";

export default async function ArticleDetailPageRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  // Await the params Promise as required in Next.js 16
  const resolvedParams = await params;

  // Add null check for params
  if (!resolvedParams || !resolvedParams.slug) {
    notFound();
  }

  // Parse the slug to extract id and actual slug
  // Format: "cuid-slug-part" where cuid is a 10-character CUID
  // We need to find the hyphen that separates the CUID from the slug

  const parts = resolvedParams.slug.split("-");

  if (parts.length < 2) {
    notFound();
  }

  // For CUIDs, the first part is the ID (10 characters)
  const id = parts[0];
  const slug = parts.slice(1).join("-");

  if (!id || !slug) {
    notFound();
  }

  return <ArticleReviewContainer articleId={id} slug={slug} />;
}
