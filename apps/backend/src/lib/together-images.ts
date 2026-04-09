import { env } from "../env";

const TOGETHER_API_URL = "https://api.together.xyz/v1/images/generations";
const DEFAULT_MODEL = "black-forest-labs/FLUX.1-schnell";

interface GenerateImageOptions {
  prompt: string;
  width?: number;
  height?: number;
  model?: string;
  steps?: number;
  n?: number;
}

interface TogetherImageResponse {
  data: Array<{
    b64_json?: string;
    url?: string;
  }>;
}

const ASPECT_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "16:9": { width: 1344, height: 768 },
  "4:3": { width: 1024, height: 768 },
  "1:1": { width: 1024, height: 1024 },
};

export function isTogetherConfigured(): boolean {
  return !!env.TOGETHER_API_KEY && env.TOGETHER_API_KEY !== "placeholder";
}

export function getDimensionsForAspectRatio(aspectRatio: string): {
  width: number;
  height: number;
} {
  return ASPECT_DIMENSIONS[aspectRatio] ?? ASPECT_DIMENSIONS["16:9"];
}

/**
 * Generate an image and return base64 data (for Cloudinary upload).
 */
export async function generateImage(
  options: GenerateImageOptions,
): Promise<string> {
  const result = await callTogetherAPI(options, "b64_json");
  if (!result.data?.[0]?.b64_json) {
    throw new Error("Together AI returned no image data");
  }
  return result.data[0].b64_json;
}

/**
 * Generate an image and return a hosted URL (no Cloudinary needed).
 */
export async function generateImageUrl(
  options: GenerateImageOptions,
): Promise<string> {
  const result = await callTogetherAPI(options, "url");
  if (!result.data?.[0]?.url) {
    throw new Error("Together AI returned no image URL");
  }
  return result.data[0].url;
}

async function callTogetherAPI(
  options: GenerateImageOptions,
  responseFormat: "b64_json" | "url",
): Promise<TogetherImageResponse> {
  const {
    prompt,
    width = 1344,
    height = 768,
    model = DEFAULT_MODEL,
    steps = 4,
    n = 1,
  } = options;

  const response = await fetch(TOGETHER_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.TOGETHER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      prompt,
      width,
      height,
      steps,
      n,
      response_format: responseFormat,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Together AI image generation failed (${response.status}): ${body}`,
    );
  }

  return (await response.json()) as TogetherImageResponse;
}
