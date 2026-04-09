import { env } from "../env";

const CLOUD_NAME = env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

interface CloudinaryOptions {
  width?: number;
  quality?: number | "auto";
  format?: "png" | "jpg" | "webp" | "auto";
}

export function buildCloudinaryUrl(
  publicId: string,
  options?: CloudinaryOptions,
): string {
  const transforms: string[] = [];
  if (options?.width) transforms.push(`w_${options.width}`);
  transforms.push(`q_${options?.quality ?? "auto"}`);
  transforms.push(`f_${options?.format ?? "auto"}`);
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transforms.join(",")}/${publicId}`;
}
