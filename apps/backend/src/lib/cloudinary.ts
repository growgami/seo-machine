import { v2 as cloudinary } from "cloudinary";

import { env } from "../env";

// Configure from environment variables
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});

interface UploadOptions {
  folder?: string;
}

interface UploadResult {
  url: string;
  publicId: string;
}

/**
 * Upload a base64 image to Cloudinary and return the URL and public ID.
 */
export async function uploadImage(
  base64Data: string,
  mimeType: string,
  options?: UploadOptions,
): Promise<UploadResult> {
  const dataUri = `data:${mimeType};base64,${base64Data}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder: options?.folder ?? "image-generation",
    resource_type: "image",
    timeout: 60000,
  });

  return { url: result.secure_url, publicId: result.public_id };
}
