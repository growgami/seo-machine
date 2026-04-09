import { GoogleGenAI } from "@google/genai";

import { env } from "../env";

const DEFAULT_MODEL = "gemini-3-pro-image-preview";

// Optional reference images for style-matched generation
const REFERENCE_IMAGE_URLS: string[] = [];

// Cache fetched reference images in memory (they don't change)
let cachedReferenceImages: Array<{ data: string; mimeType: string }> | null =
  null;

async function getStyleReferences(): Promise<
  Array<{ data: string; mimeType: string }>
> {
  if (cachedReferenceImages) return cachedReferenceImages;

  console.log(
    `[GeminiImages] Fetching ${REFERENCE_IMAGE_URLS.length} style reference images...`,
  );
  const results = await Promise.allSettled(
    REFERENCE_IMAGE_URLS.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      const buffer = await res.arrayBuffer();
      return {
        data: Buffer.from(buffer).toString("base64"),
        mimeType: res.headers.get("content-type") ?? "image/png",
      };
    }),
  );

  const fetched = results
    .filter(
      (r): r is PromiseFulfilledResult<{ data: string; mimeType: string }> =>
        r.status === "fulfilled",
    )
    .map((r) => r.value);

  // Only cache if at least one image was fetched — avoid permanently caching
  // an empty array when all fetches fail ([] is truthy, blocks future retries)
  if (fetched.length > 0) {
    cachedReferenceImages = fetched;
  }

  console.log(
    `[GeminiImages] Loaded ${fetched.length}/${REFERENCE_IMAGE_URLS.length} reference images`,
  );
  return fetched;
}

interface GenerateImageOptions {
  prompt: string;
  size?: "1K" | "2K" | "4K";
  aspectRatio?: string;
  model?: string;
  referenceImages?: Array<{ data: string; mimeType: string }>;
  useStyleReferences?: boolean;
}

export function isGeminiImageConfigured(): boolean {
  const key = env.GEMINI_IMAGE_API_KEY || env.GOOGLE_AI_STUDIO_KEY;
  return !!key && key !== "placeholder";
}

function getImageApiKey(): string {
  return env.GEMINI_IMAGE_API_KEY || env.GOOGLE_AI_STUDIO_KEY;
}

/**
 * Generate an image using Gemini Pro with optional style references.
 */
export async function generateImage(
  options: GenerateImageOptions,
): Promise<string> {
  const {
    prompt,
    size = "2K",
    aspectRatio = "16:9",
    model = DEFAULT_MODEL,
    referenceImages,
    useStyleReferences = true,
  } = options;

  const apiKey = getImageApiKey();
  if (!apiKey) {
    throw new Error("No Gemini image API key configured");
  }

  const ai = new GoogleGenAI({ apiKey });

  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [];

  // Include style reference images if configured
  if (useStyleReferences) {
    const refs = await getStyleReferences();
    for (const img of refs) {
      parts.push({ inlineData: img });
    }
  }

  // Include any additional reference images
  if (referenceImages) {
    for (const img of referenceImages) {
      parts.push({ inlineData: img });
    }
  }

  // Style instruction + user prompt
  const styleInstruction = useStyleReferences
    ? "Create an image that matches the exact visual style of the reference images above. Copy their color palette, rendering style, composition approach, and level of detail precisely. "
    : "";

  parts.push({ text: styleInstruction + prompt });

  const response = await ai.models.generateContent({
    model,
    config: {
      responseModalities: ["IMAGE", "TEXT"],
      imageConfig: {
        imageSize: size,
        aspectRatio,
      },
    },
    contents: [{ role: "user", parts }],
  });

  const responseParts = response.candidates?.[0]?.content?.parts;
  if (!responseParts) {
    throw new Error("Gemini returned no content");
  }

  const imagePart = responseParts.find((p) => p.inlineData?.data);
  if (!imagePart?.inlineData?.data) {
    throw new Error("Gemini returned no image data");
  }

  return imagePart.inlineData.data;
}
