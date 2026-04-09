export interface ArticleRef {
  slug: string;
  keywords: string;
  title: string;
}

export interface ClusterMapResult {
  pillar: string;
  supporting: {
    keyword: string;
    status: "published" | "missing";
    slug?: string;
  }[];
}

export function generateClusterMap(
  pillarKeyword: string,
  existingArticles: ArticleRef[],
): ClusterMapResult {
  const pillarNorm = normalize(pillarKeyword);

  // Articles that belong to this cluster — keyword list contains the pillar
  const clusterArticles = existingArticles.filter((a) => {
    const keywords = splitKeywords(a.keywords);
    return keywords.some(
      (k) =>
        normalize(k).includes(pillarNorm) || pillarNorm.includes(normalize(k)),
    );
  });

  // Collect all unique supporting keywords across the cluster
  const keywordMap = new Map<string, { slug: string; title: string }>();
  for (const article of clusterArticles) {
    for (const kw of splitKeywords(article.keywords)) {
      const key = normalize(kw);
      if (key && key !== pillarNorm && !keywordMap.has(key)) {
        keywordMap.set(key, { slug: article.slug, title: article.title });
      }
    }
  }

  // Identify gaps: keywords mentioned in titles/keywords of published articles
  // but with no dedicated article (no slug whose primary keyword matches)
  const supporting: ClusterMapResult["supporting"] = Array.from(
    keywordMap.entries(),
  ).map(([keyword, ref]) => ({
    keyword,
    status: "published" as const,
    slug: ref.slug,
  }));

  // Flag pillar itself as a supporting gap if no article directly targets it
  const pillarCovered = existingArticles.some((a) =>
    splitKeywords(a.keywords).some((k) => normalize(k) === pillarNorm),
  );
  if (!pillarCovered) {
    supporting.unshift({ keyword: pillarKeyword, status: "missing" as const });
  }

  return {
    pillar: pillarKeyword,
    supporting,
  };
}

function normalize(str: string): string {
  return str.toLowerCase().trim();
}

function splitKeywords(keywords: string): string[] {
  return keywords
    .split(/[,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);
}
