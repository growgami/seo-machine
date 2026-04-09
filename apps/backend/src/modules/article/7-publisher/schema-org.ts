/**
 * Generate BreadcrumbList JSON-LD schema for article pages.
 */
export function generateBreadcrumbSchema(
  baseUrl: string,
  category: string,
  title: string,
  slug: string,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: baseUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: category || "Learn",
        item: `${baseUrl}/learn`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: title,
        item: `${baseUrl}/learn/${slug}`,
      },
    ],
  };
}

/**
 * Generate FAQ JSON-LD schema from a list of Q&A pairs.
 * Used for articles with FAQ sections to earn rich snippets.
 */
export function generateFAQSchema(
  faqs: { question: string; answer: string }[],
): Record<string, unknown> | null {
  if (faqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/**
 * Extract FAQ pairs from markdown content.
 * Looks for Q&A patterns like "### Question?" followed by an answer paragraph.
 */
export function extractFAQsFromMarkdown(
  content: string,
): { question: string; answer: string }[] {
  const faqs: { question: string; answer: string }[] = [];
  const lines = content.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // Match headings that end with "?" (likely FAQ questions)
    const questionMatch = line.match(/^#{2,4}\s+(.+\?)\s*$/);
    if (questionMatch) {
      // Collect the next paragraph as the answer
      const answerLines: string[] = [];
      for (let j = i + 1; j < lines.length; j++) {
        const nextLine = lines[j].trim();
        if (nextLine === "") {
          if (answerLines.length > 0) break;
          continue;
        }
        if (nextLine.startsWith("#")) break;
        answerLines.push(
          nextLine
            .replace(/\*\*([^*]+)\*\*/g, "$1")
            .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
        );
      }
      if (answerLines.length > 0) {
        faqs.push({
          question: questionMatch[1],
          answer: answerLines.join(" "),
        });
      }
    }
  }

  return faqs;
}
