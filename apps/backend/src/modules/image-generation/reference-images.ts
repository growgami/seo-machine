/**
 * Reference images for style matching in image generation.
 * Override via REFERENCE_IMAGE_URLS env var (comma-separated).
 */
export const REFERENCE_IMAGE_URLS: string[] = process.env.REFERENCE_IMAGE_URLS
  ? process.env.REFERENCE_IMAGE_URLS.split(",").map((u) => u.trim())
  : [];
