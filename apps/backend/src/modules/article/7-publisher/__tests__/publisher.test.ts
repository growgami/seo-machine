import { describe, expect, it } from "bun:test";

import { DEFAULT_BRAND_CONFIG } from "@seo-machine/brand-config";

import { injectInlineAssetsIntoMarkdown } from "../image-injector";
import { convertMarkdownToRichText } from "../rich-text";
import {
  detectHowToSchema,
  generateArticleSchema,
  generateSeoFields,
  generateSpeakableSchema,
} from "../seo";
import { generateCtaBlock, generateUtmLink } from "../utm";

const TEST_BRAND = {
  ...DEFAULT_BRAND_CONFIG,
  brandName: "Acme",
  brandUrl: "https://example.com",
};

describe("publisher", () => {
  describe("generateSeoFields", () => {
    it("truncates seoTitle at 60 chars", () => {
      const longTitle = "A".repeat(65);
      const { seoTitle } = generateSeoFields(
        longTitle,
        "Some content paragraph here that is substantive enough.",
      );
      expect(seoTitle.length).toBeLessThanOrEqual(60);
      expect(seoTitle.endsWith("...")).toBe(true);
    });

    it("preserves seoTitle under 60 chars", () => {
      const title = "Short title";
      const { seoTitle } = generateSeoFields(
        title,
        "Some content paragraph here that is long enough to be used.",
      );
      expect(seoTitle).toBe("Short title");
    });

    it("truncates ogTitle at 70 chars", () => {
      const longTitle = "B".repeat(75);
      const { ogTitle } = generateSeoFields(longTitle, "Content");
      expect(ogTitle.length).toBeLessThanOrEqual(70);
      expect(ogTitle.endsWith("...")).toBe(true);
    });

    it("seoDescription and ogDescription are equal", () => {
      const { seoDescription, ogDescription } = generateSeoFields(
        "Title",
        "This is a long enough content paragraph that should be used as the description for SEO purposes.",
      );
      expect(seoDescription).toBe(ogDescription);
    });

    it("seoDescription is max 160 chars", () => {
      const longContent = "Word ".repeat(200);
      const { seoDescription } = generateSeoFields("Title", longContent);
      expect(seoDescription.length).toBeLessThanOrEqual(160);
    });

    it("skips heading lines for description", () => {
      const content = `## Heading\n\nThis is the real first paragraph with enough content to qualify as a description.`;
      const { seoDescription } = generateSeoFields("Title", content);
      expect(seoDescription).not.toMatch(/^##/);
    });

    it("falls back to title if no valid paragraph found", () => {
      const { seoDescription } = generateSeoFields(
        "My Title",
        "## Only a heading\n| table |",
      );
      expect(seoDescription.length).toBeGreaterThan(0);
    });
  });

  describe("generateArticleSchema", () => {
    it("returns correct @type and @context", () => {
      const schema = generateArticleSchema({
        title: "Test",
        description: "Desc",
        url: "https://example.com/test",
        publishedAt: "2026-01-01",
        publisherName: "Acme",
      });
      expect(schema["@type"]).toBe("Article");
      expect(schema["@context"]).toBe("https://schema.org");
    });

    it("uses Person type when author provided", () => {
      const schema = generateArticleSchema({
        title: "Test",
        description: "Desc",
        url: "https://example.com",
        publishedAt: "2026-01-01",
        publisherName: "Acme",
        author: { name: "Alice", jobTitle: "Editor" },
      }) as any;
      expect(schema.author["@type"]).toBe("Person");
      expect(schema.author.name).toBe("Alice");
    });

    it("defaults to Organization author when none provided", () => {
      const schema = generateArticleSchema({
        title: "Test",
        description: "Desc",
        url: "https://example.com",
        publishedAt: "2026-01-01",
        publisherName: "Acme",
      }) as any;
      expect(schema.author["@type"]).toBe("Organization");
      expect(schema.author.name).toBe("Acme");
    });

    it("includes datePublished and dateModified", () => {
      const schema = generateArticleSchema({
        title: "T",
        description: "D",
        url: "https://example.com",
        publishedAt: "2026-03-17",
        publisherName: "Acme",
      }) as any;
      expect(schema.datePublished).toBe("2026-03-17");
      expect(schema.dateModified).toBe("2026-03-17");
    });
  });

  describe("detectHowToSchema", () => {
    it("returns null when fewer than 3 steps", () => {
      const result = detectHowToSchema("Title", "1. Step one\n2. Step two");
      expect(result).toBeNull();
    });

    it("generates HowTo schema for 3+ steps", () => {
      const content =
        "1. First step here\n2. Second step here\n3. Third step here";
      const schema = detectHowToSchema("How to do it", content) as any;
      expect(schema).not.toBeNull();
      expect(schema["@type"]).toBe("HowTo");
      expect(schema.step.length).toBe(3);
    });

    it("strips markdown from step text", () => {
      const content =
        "1. **Bold step** here\n2. `code step` here\n3. Third plain step";
      const schema = detectHowToSchema("Title", content) as any;
      expect(schema.step[0].text).not.toContain("**");
      expect(schema.step[1].text).not.toContain("`");
    });
  });

  describe("generateSpeakableSchema", () => {
    it("returns null when no paragraph > 80 chars found", () => {
      const result = generateSpeakableSchema(
        "https://example.com",
        "## Heading\nShort.",
      );
      expect(result).toBeNull();
    });

    it("generates Speakable schema when long paragraph exists", () => {
      const longParagraph =
        "This is a long enough paragraph that should qualify for speakable schema generation in Google Search Console.";
      const schema = generateSpeakableSchema(
        "https://example.com",
        longParagraph,
      ) as any;
      expect(schema).not.toBeNull();
      expect(schema["@type"]).toBe("WebPage");
      expect(schema.speakable).toBeDefined();
    });
  });

  describe("generateUtmLink", () => {
    it("includes utm_source=blog", () => {
      const link = generateUtmLink(TEST_BRAND, "my-article");
      expect(link).toContain("utm_source=blog");
    });

    it("includes utm_medium=article", () => {
      const link = generateUtmLink(TEST_BRAND, "my-article");
      expect(link).toContain("utm_medium=article");
    });

    it("includes slug as utm_campaign", () => {
      const link = generateUtmLink(TEST_BRAND, "my-guide");
      expect(link).toContain("utm_campaign=my-guide");
    });

    it("uses brand URL as base", () => {
      const link = generateUtmLink(TEST_BRAND, "test");
      expect(link).toContain("example.com");
    });

    it("returns different links for different slugs", () => {
      const a = generateUtmLink(TEST_BRAND, "article-a");
      const b = generateUtmLink(TEST_BRAND, "article-b");
      expect(a).not.toBe(b);
    });
  });

  describe("generateCtaBlock", () => {
    it("contains the UTM link for the slug", () => {
      const cta = generateCtaBlock(TEST_BRAND, "my-slug");
      const utmLink = generateUtmLink(TEST_BRAND, "my-slug");
      expect(cta).toContain(utmLink);
    });

    it("includes the brand name", () => {
      const cta = generateCtaBlock(TEST_BRAND, "slug");
      expect(cta).toContain("Acme");
    });

    it("starts with separator", () => {
      const cta = generateCtaBlock(TEST_BRAND, "slug");
      expect(cta).toContain("---");
    });
  });

  describe("injectInlineAssetsIntoMarkdown", () => {
    it("inserts image after matching heading", () => {
      const markdown = "## How It Works\n\nSome body text here.";
      const result = injectInlineAssetsIntoMarkdown(markdown, [
        {
          afterHeading: "How It Works",
          altText: "Diagram",
          url: "https://cdn.example.com/img.png",
        },
      ]);
      expect(result).toContain("![Diagram](https://cdn.example.com/img.png)");
    });

    it("normalizes heading markers before matching", () => {
      const markdown = "### Deep Heading\n\nContent.";
      const result = injectInlineAssetsIntoMarkdown(markdown, [
        {
          afterHeading: "Deep Heading",
          altText: "alt",
          url: "https://cdn.example.com/x.png",
        },
      ]);
      expect(result).toContain("![alt]");
    });

    it("returns unchanged markdown when no heading matches", () => {
      const markdown = "## Real Heading\n\nContent.";
      const result = injectInlineAssetsIntoMarkdown(markdown, [
        {
          afterHeading: "Non-existent Heading",
          altText: "alt",
          url: "https://example.com/img.png",
        },
      ]);
      expect(result).not.toContain("![alt]");
      expect(result).toContain("## Real Heading");
    });

    it("returns original when no placements given", () => {
      const markdown = "## Section\n\nBody text.";
      const result = injectInlineAssetsIntoMarkdown(markdown, []);
      expect(result).toBe(markdown);
    });
  });

  describe("convertMarkdownToRichText", () => {
    it("returns a document node", async () => {
      const result = (await convertMarkdownToRichText(
        "# Hello\n\nParagraph.",
      )) as any;
      expect(result.nodeType).toBe("document");
    });

    it("converts heading to heading node", async () => {
      const result = (await convertMarkdownToRichText("# Title")) as any;
      const headings = result.content.filter(
        (n: any) => n.nodeType === "heading-1",
      );
      expect(headings.length).toBe(1);
    });

    it("converts paragraph text", async () => {
      const result = (await convertMarkdownToRichText(
        "Just a paragraph.",
      )) as any;
      const paragraphs = result.content.filter(
        (n: any) => n.nodeType === "paragraph",
      );
      expect(paragraphs.length).toBe(1);
    });

    it("converts bold inline as bold mark", async () => {
      const result = (await convertMarkdownToRichText("**bold text**")) as any;
      const para = result.content[0];
      const textNodes = para.content ?? [];
      const boldNode = textNodes.find((n: any) =>
        n.marks?.some((m: any) => m.type === "bold"),
      );
      expect(boldNode).toBeDefined();
    });

    it("converts unordered list", async () => {
      const result = (await convertMarkdownToRichText(
        "- item one\n- item two",
      )) as any;
      const lists = result.content.filter(
        (n: any) => n.nodeType === "unordered-list",
      );
      expect(lists.length).toBe(1);
      expect(lists[0].content.length).toBe(2);
    });

    it("converts ordered list", async () => {
      const result = (await convertMarkdownToRichText(
        "1. first\n2. second",
      )) as any;
      const lists = result.content.filter(
        (n: any) => n.nodeType === "ordered-list",
      );
      expect(lists.length).toBe(1);
    });

    it("injects embedded-asset-block when assetIdsByUrl provided", async () => {
      const url = "https://cdn.example.com/img.png";
      const markdown = `![Alt](${url})`;
      const result = (await convertMarkdownToRichText(markdown, {
        assetIdsByUrl: { [url]: "asset-abc123" },
      })) as any;
      const assets = result.content.filter(
        (n: any) => n.nodeType === "embedded-asset-block",
      );
      expect(assets.length).toBe(1);
      expect(assets[0].data.target.sys.id).toBe("asset-abc123");
    });
  });
});
