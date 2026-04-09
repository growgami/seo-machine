export function detectCannibalization(
  newKeywords: string[],
  existingArticles: { slug: string; keywords: string }[],
): {
  conflicts: { slug: string; overlap: string[]; overlapPercent: number }[];
} {
  const normalizedNew = newKeywords.map((k) => k.toLowerCase().trim());
  const conflicts: {
    slug: string;
    overlap: string[];
    overlapPercent: number;
  }[] = [];

  for (const article of existingArticles) {
    const existing = article.keywords
      .split(",")
      .map((k) => k.toLowerCase().trim())
      .filter((k) => k.length > 0);

    if (existing.length === 0) continue;

    const overlap = normalizedNew.filter((k) => existing.includes(k));
    const overlapPercent =
      (overlap.length / Math.max(normalizedNew.length, existing.length)) * 100;

    if (overlapPercent > 40) {
      conflicts.push({
        slug: article.slug,
        overlap,
        overlapPercent: Math.round(overlapPercent * 10) / 10,
      });
    }
  }

  return { conflicts };
}
