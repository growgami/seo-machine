import type { BrandConfig } from "@seo-machine/brand-config";

/**
 * Build a UTM-tagged link to the brand's primary CTA URL. The base URL
 * comes from `brand.brandUrl`. To override (e.g. send users to a specific
 * landing page) set `BRAND_CTA_URL` in env.
 */
export function generateUtmLink(brand: BrandConfig, slug: string): string {
  const base = process.env.BRAND_CTA_URL ?? brand.brandUrl;
  const params = new URLSearchParams({
    utm_source: "blog",
    utm_medium: "article",
    utm_campaign: slug,
  });
  return `${base}?${params.toString()}`;
}

export function generateCtaBlock(brand: BrandConfig, slug: string): string {
  const link = generateUtmLink(brand, slug);
  return `\n\n---\n\n**Ready to get started with ${brand.brandName}?** [Learn more](${link}).\n`;
}
