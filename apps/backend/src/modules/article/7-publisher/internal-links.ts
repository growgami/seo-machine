const MAX_INTERNAL_LINKS = 5;

export interface PublishedArticleRef {
  slug: string;
  title: string;
  keywords: string;
}

export interface InternalLinkSuggestion {
  anchorText: string;
  targetSlug: string;
  position: number;
}

export function suggestInternalLinks(
  articleMarkdown: string,
  publishedArticles: PublishedArticleRef[],
): InternalLinkSuggestion[] {
  const suggestions: InternalLinkSuggestion[] = [];
  const usedSlugs = new Set<string>();

  for (const article of publishedArticles) {
    if (suggestions.length >= MAX_INTERNAL_LINKS) break;
    if (usedSlugs.has(article.slug)) continue;

    const keywords = article.keywords
      .split(/[,;]+/)
      .map((k) => k.trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length); // longest first to prefer specific matches

    for (const keyword of keywords) {
      if (!keyword) continue;
      const regex = new RegExp(`\\b${escapeRegex(keyword)}\\b`, "i");
      const match = regex.exec(articleMarkdown);
      if (match) {
        suggestions.push({
          anchorText: match[0],
          targetSlug: article.slug,
          position: match.index,
        });
        usedSlugs.add(article.slug);
        break;
      }
    }
  }

  return suggestions.sort((a, b) => a.position - b.position);
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
