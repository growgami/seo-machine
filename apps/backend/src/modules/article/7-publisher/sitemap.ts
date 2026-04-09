import type { BrandConfig } from "@seo-machine/brand-config";

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSiteUrl(brand: BrandConfig, slug: string): string {
  const path = brand.publisherPathTemplate.replace("{slug}", slug);
  const base = brand.brandUrl.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function generateSitemapEntry(
  brand: BrandConfig,
  slug: string,
  publishedAt: string,
  priority = 0.7,
): string {
  const url = escapeXml(buildSiteUrl(brand, slug));
  // Normalize to YYYY-MM-DD
  const lastmod = publishedAt.slice(0, 10);
  return [
    "  <url>",
    `    <loc>${url}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <changefreq>monthly</changefreq>`,
    `    <priority>${priority.toFixed(1)}</priority>`,
    "  </url>",
  ].join("\n");
}

export function buildSitemapXml(
  brand: BrandConfig,
  entries: { slug: string; publishedAt: string; priority?: number }[],
): string {
  const entryXml = entries
    .map((e) => generateSitemapEntry(brand, e.slug, e.publishedAt, e.priority))
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entryXml,
    "</urlset>",
  ].join("\n");
}
