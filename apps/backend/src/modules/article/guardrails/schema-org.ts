import type { BrandConfig } from "@seo-machine/brand-config";

export interface SchemaOrgArticle {
  "@context": "https://schema.org";
  "@type": "Article";
  headline: string;
  description: string;
  datePublished?: string;
  dateModified?: string;
  author: {
    "@type": "Organization";
    name: string;
    url: string;
  };
  publisher: {
    "@type": "Organization";
    name: string;
    url: string;
    logo: {
      "@type": "ImageObject";
      url: string;
    };
  };
  image?: string;
  mainEntityOfPage?: string;
}

export interface SchemaOrgFAQ {
  "@context": "https://schema.org";
  "@type": "FAQPage";
  mainEntity: {
    "@type": "Question";
    name: string;
    acceptedAnswer: {
      "@type": "Answer";
      text: string;
    };
  }[];
}

function buildPublisherUrl(brand: BrandConfig, slug: string): string {
  const path = brand.publisherPathTemplate.replace("{slug}", slug);
  return `${brand.brandUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export function generateArticleSchema(
  brand: BrandConfig,
  params: {
    title: string;
    description: string;
    slug: string;
    imageUrl?: string;
    datePublished?: string;
  },
): SchemaOrgArticle {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: params.title,
    description: params.description,
    datePublished: params.datePublished,
    author: {
      "@type": "Organization",
      name: brand.schemaOrgOrg.name,
      url: brand.schemaOrgOrg.url,
    },
    publisher: {
      "@type": "Organization",
      name: brand.schemaOrgOrg.name,
      url: brand.schemaOrgOrg.url,
      logo: {
        "@type": "ImageObject",
        url: brand.schemaOrgOrg.logo,
      },
    },
    image: params.imageUrl,
    mainEntityOfPage: buildPublisherUrl(brand, params.slug),
  };
}

export function generateFAQSchema(
  faqs: { question: string; answer: string }[],
): SchemaOrgFAQ {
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

export function extractFAQsFromMarkdown(
  markdown: string,
): { question: string; answer: string }[] {
  const faqs: { question: string; answer: string }[] = [];
  const lines = markdown.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.endsWith("?") && (line.startsWith("#") || line.startsWith("**"))) {
      const question = line.replace(/^#+\s*/, "").replace(/\*\*/g, "");
      const answerLines: string[] = [];
      for (let j = i + 1; j < lines.length; j++) {
        const nextLine = lines[j].trim();
        if (nextLine === "" && answerLines.length > 0) break;
        if (nextLine.startsWith("#")) break;
        if (nextLine) answerLines.push(nextLine);
      }
      if (answerLines.length > 0) {
        faqs.push({ question, answer: answerLines.join(" ") });
      }
    }
  }

  return faqs;
}
