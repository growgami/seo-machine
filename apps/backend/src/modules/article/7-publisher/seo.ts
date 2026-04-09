export function generateSeoFields(
  title: string,
  content: string,
  metadataDescription?: string,
): {
  seoTitle: string;
  seoDescription: string;
  ogTitle: string;
  ogDescription: string;
} {
  const seoTitle = title.length > 60 ? title.substring(0, 57) + "..." : title;

  // Prefer the pipeline-provided description over extraction from body text
  const seoDescription = metadataDescription?.trim()
    ? metadataDescription.trim().slice(0, 160)
    : extractDescription(content, title, 160);

  // OG title can be slightly longer than SEO title (70 chars max)
  const ogTitle = title.length > 70 ? title.substring(0, 67) + "..." : title;

  return {
    seoTitle,
    seoDescription,
    ogTitle,
    ogDescription: seoDescription,
  };
}

function extractDescription(
  content: string,
  title: string,
  maxLength: number,
): string {
  const lines = content.split("\n").map((l) => l.trim());

  // Find the first substantive paragraph suitable for a description/subtitle.
  // Skip headings, tables, code, images, bold-only lines, and data-heavy lines
  // that read like body content rather than summaries.
  const candidate = lines.find(
    (l) =>
      l.length > 40 &&
      !l.startsWith("#") &&
      !l.startsWith("|") &&
      !l.startsWith("```") &&
      !l.startsWith("![") &&
      !l.startsWith("---") &&
      !l.startsWith("-") &&
      !l.startsWith(">") &&
      !/^\*\*[^*]+\*\*$/.test(l) && // skip bold-only lines like "**Key Takeaway**"
      !/^\d/.test(l) && // skip lines starting with numbers (e.g. "1." or "$265 billion...")
      !l.startsWith("$") && // skip lines starting with dollar amounts
      (l.match(/\d/g) || []).length / l.length < 0.08, // skip data-heavy lines (>8% digits)
  );

  if (!candidate) {
    return (
      lines.find(
        (l) =>
          l.length > 0 &&
          !l.startsWith("#") &&
          !l.startsWith("|") &&
          !l.startsWith(">") &&
          !l.startsWith("-") &&
          !l.startsWith("`"),
      ) ?? title.slice(0, maxLength)
    );
  }

  // Strip markdown formatting
  const clean = candidate
    .replace(/\*\*([^*]+)\*\*/g, "$1") // bold
    .replace(/\*([^*]+)\*/g, "$1") // italic
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links
    .replace(/`([^`]+)`/g, "$1") // inline code
    .trim();

  if (clean.length <= maxLength) return clean;

  // Truncate at last word boundary before maxLength
  const truncated = clean.substring(0, maxLength - 3);
  const lastSpace = truncated.lastIndexOf(" ");
  return (
    (lastSpace > 0 ? truncated.substring(0, lastSpace) : truncated) + "..."
  );
}

/**
 * Generate Article JSON-LD schema with Person author for E-E-A-T signals.
 *
 * Pass a brand-driven publisher name (defaults to "Publisher" if omitted) so
 * the JSON-LD reflects whichever brand the SEO Machine is currently configured
 * for. Callers should fetch the brand config and pass it through.
 */
export function generateArticleSchema(options: {
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  publisherName: string;
  author?: { name: string; jobTitle?: string; url?: string };
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: options.title,
    description: options.description,
    url: options.url,
    datePublished: options.publishedAt,
    dateModified: options.publishedAt,
    author: options.author
      ? {
          "@type": "Person",
          name: options.author.name,
          ...(options.author.jobTitle && { jobTitle: options.author.jobTitle }),
          ...(options.author.url && { sameAs: [options.author.url] }),
        }
      : { "@type": "Organization", name: options.publisherName },
    publisher: {
      "@type": "Organization",
      name: options.publisherName,
    },
  };
}

/**
 * Detect numbered step lists in markdown and generate HowTo JSON-LD.
 * Returns null if no step-by-step pattern is found.
 */
export function detectHowToSchema(
  title: string,
  content: string,
): Record<string, unknown> | null {
  // Match ordered lists (1. Step text, 2. Step text, etc.)
  const stepPattern = /^\d+\.\s+(.+)$/gm;
  const steps: string[] = [];
  for (const match of content.matchAll(stepPattern)) {
    const text = match[1]
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .trim();
    if (text.length > 10) steps.push(text);
  }

  if (steps.length < 3) return null;

  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: title,
    step: steps.map((text, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      text,
    })),
  };
}

/**
 * Generate Speakable schema marking the article's first substantive paragraph
 * as quotable by Google Assistant and AI Overviews.
 */
export function generateSpeakableSchema(
  url: string,
  content: string,
): Record<string, unknown> | null {
  const lines = content.split("\n").map((l) => l.trim());
  const firstParagraph = lines.find(
    (l) =>
      l.length > 80 &&
      !l.startsWith("#") &&
      !l.startsWith("|") &&
      !l.startsWith("```") &&
      !l.startsWith("!["),
  );
  if (!firstParagraph) return null;

  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    url,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [".article-summary", ".article-intro"],
    },
  };
}
