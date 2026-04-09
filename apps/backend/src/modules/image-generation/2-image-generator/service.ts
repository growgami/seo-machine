import type {
  DescriptionGeneratorData,
  GeneratedImage,
  ImageGenerationMetadata,
  ImageGeneratorData,
} from "../model";
import { createImageGenerated } from "@seo-machine/ws/image-generation";

import { env } from "../../../env";
import { uploadImage } from "../../../lib/cloudinary";
import {
  generateImage as generateGeminiImage,
  isGeminiImageConfigured,
} from "../../../lib/gemini-images";
import {
  generateImageUrl,
  isTogetherConfigured,
} from "../../../lib/together-images";
import { ImageGenerationWS } from "../connections";
import { ImageGenerationRepository } from "../db";
import { REFERENCE_IMAGE_URLS } from "../reference-images";
import { buildUsage, runStep, type StepDataBase } from "../utils";

const LOG_PREFIX = "[ImageGenerator]";

export const ImageGeneratorService = { run };

type ImageGeneratorStepData = StepDataBase<ImageGeneratorData>;

interface RunOptions {
  metadata?: ImageGenerationMetadata;
  abortSignal?: AbortSignal;
}

const STYLE_PROMPT = `Create a clean, modern editorial illustration. Flat shading, restrained palette, no photorealism, no people, no stock-photo aesthetics. The illustration should suit a long-form blog article — calm, professional, and visually clear.`;

async function run(workflowId: string, options?: RunOptions) {
  let { metadata } = options ?? {};
  const { abortSignal } = options ?? {};

  await runStep(
    {
      workflowId,
      step: 2,
      runningMessage: "Generating images...",
      completeMessage: "Images generated.",
    },
    async (ctx) => {
      if (!metadata) {
        metadata = await ImageGenerationRepository.getMetadata(workflowId);
      }

      const step1Data = await ImageGenerationRepository.getStepData<
        StepDataBase<DescriptionGeneratorData>
      >(workflowId, 1);
      if (!step1Data?.data?.descriptions) {
        throw new Error("Step 1 data missing or malformed");
      }
      const { descriptions } = step1Data.data;

      if (!metadata.imagesPerDescription) {
        throw new Error("Metadata missing imagesPerDescription");
      }
      const { imagesPerDescription } = metadata;
      const images: GeneratedImage[] = [];

      const useGemini = isGeminiImageConfigured();
      const useTogether = !useGemini && isTogetherConfigured();
      const provider = useGemini
        ? "Gemini Pro"
        : useTogether
          ? "Together AI FLUX"
          : "none";

      console.log(
        `${LOG_PREFIX} Starting generation for workflow ${workflowId}`,
      );
      console.log(
        `${LOG_PREFIX} ${descriptions.length} descriptions x ${imagesPerDescription} images = ${descriptions.length * imagesPerDescription} total`,
      );
      console.log(`${LOG_PREFIX} Provider: ${provider}`);

      // For Gemini: optionally fetch reference images for style matching
      let referenceImageParts:
        | Array<{ data: string; mimeType: string }>
        | undefined;
      if (useGemini && REFERENCE_IMAGE_URLS.length > 0) {
        console.log(
          `${LOG_PREFIX} Fetching ${REFERENCE_IMAGE_URLS.length} reference images...`,
        );
        referenceImageParts = await Promise.all(
          REFERENCE_IMAGE_URLS.map(async (url) => {
            const res = await fetch(url);
            if (!res.ok)
              throw new Error(
                `Reference image fetch failed (${res.status}): ${url}`,
              );
            const buffer = await res.arrayBuffer();
            return {
              data: Buffer.from(buffer).toString("base64"),
              mimeType: res.headers.get("content-type") ?? "image/png",
            };
          }),
        );
        console.log(`${LOG_PREFIX} Reference images ready`);
      }

      const startTime = performance.now();
      const totalImages = descriptions.length * imagesPerDescription;
      let currentImage = 0;

      for (const desc of descriptions) {
        for (let imgIdx = 0; imgIdx < imagesPerDescription; imgIdx++) {
          currentImage++;
          const imageLabel = `image ${currentImage}/${totalImages}`;

          ctx.updateMessage(
            `Generating image ${currentImage} of ${totalImages}...`,
          );

          try {
            if (abortSignal?.aborted) {
              throw new DOMException("Aborted", "AbortError");
            }
            const requestStart = performance.now();
            let url: string;
            let publicId = "";

            const prompt = `${STYLE_PROMPT}\nTopic: ${desc.description}`;

            if (useGemini) {
              console.log(
                `${LOG_PREFIX} [${imageLabel}] Gemini Pro (desc: "${desc.description.substring(0, 60)}...")`,
              );

              const base64Data = await generateGeminiImage({
                prompt,
                size: "2K",
                aspectRatio: "16:9",
                referenceImages: referenceImageParts,
              });

              const genDuration = (
                (performance.now() - requestStart) /
                1000
              ).toFixed(1);
              console.log(
                `${LOG_PREFIX} [${imageLabel}] Image received (${Math.round(base64Data.length / 1024)}KB, ${genDuration}s)`,
              );

              // Try Cloudinary upload
              const hasCloudinary =
                env.CLOUDINARY_CLOUD_NAME !== "placeholder" &&
                env.CLOUDINARY_API_KEY !== "placeholder" &&
                env.CLOUDINARY_API_SECRET !== "placeholder";

              if (hasCloudinary) {
                try {
                  const uploaded = await uploadImage(base64Data, "image/png", {
                    folder: `image-generation/${workflowId}`,
                  });
                  url = uploaded.url;
                  publicId = uploaded.publicId;
                } catch {
                  console.warn(
                    `${LOG_PREFIX} [${imageLabel}] Cloudinary upload failed, using data URL`,
                  );
                  url = `data:image/png;base64,${base64Data}`;
                }
              } else {
                url = `data:image/png;base64,${base64Data}`;
              }
            } else if (useTogether) {
              console.log(
                `${LOG_PREFIX} [${imageLabel}] Together AI FLUX (desc: "${desc.description.substring(0, 60)}...")`,
              );
              url = await generateImageUrl({
                prompt,
                width: 1344,
                height: 768,
              });
              const genDuration = (
                (performance.now() - requestStart) /
                1000
              ).toFixed(1);
              console.log(
                `${LOG_PREFIX} [${imageLabel}] URL received (${genDuration}s)`,
              );
            } else {
              console.warn(
                `${LOG_PREFIX} [${imageLabel}] No image provider configured`,
              );
              continue;
            }

            const generatedImage: GeneratedImage = {
              descriptionIndex: desc.index,
              imageIndex: imgIdx,
              url,
              publicId,
            };
            images.push(generatedImage);

            ImageGenerationWS.broadcastEvent(
              workflowId,
              createImageGenerated(workflowId, generatedImage),
            );
            console.log(`${LOG_PREFIX} [${imageLabel}] Broadcast to clients`);
          } catch (error) {
            if (
              error instanceof Error &&
              (error.name === "AbortError" || abortSignal?.aborted)
            ) {
              throw error;
            }
            console.error(
              `${LOG_PREFIX} [${imageLabel}] Error:`,
              error instanceof Error ? error.message : error,
            );
          }
        }
      }

      const durationMs = Math.floor(performance.now() - startTime);
      console.log(
        `${LOG_PREFIX} Complete: ${images.length}/${totalImages} images in ${(durationMs / 1000).toFixed(1)}s`,
      );

      const data: ImageGeneratorStepData = {
        data: { images },
        usage: buildUsage(
          { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
          durationMs,
        ),
      };

      await ImageGenerationRepository.setStepData(workflowId, 2, data);
      return data;
    },
  );
}
