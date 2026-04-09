import { Elysia, t } from "elysia";
import { studioService } from "./service";
import type { ClaimResolutionRecord } from "./types";

export const studioController = new Elysia({ prefix: "/studio" })
  .put(
    "/:workflowId/content",
    async ({ params, body }) => {
      await studioService.saveContent({
        workflowId: params.workflowId,
        content: body.content,
        title: body.title,
        subtitle: body.subtitle,
        metaDescription: body.metaDescription,
      });
      return { success: true };
    },
    {
      params: t.Object({ workflowId: t.String() }),
      body: t.Object({
        content: t.String(),
        title: t.Optional(t.String()),
        subtitle: t.Optional(t.String()),
        metaDescription: t.Optional(t.String()),
      }),
    },
  )

  .get(
    "/:workflowId/content",
    async ({ params }) => {
      return { data: await studioService.getContent(params.workflowId) };
    },
    {
      params: t.Object({ workflowId: t.String() }),
    },
  )

  .get(
    "/:workflowId/images",
    async ({ params }) => {
      return { data: (await studioService.getImages(params.workflowId)) ?? [] };
    },
    {
      params: t.Object({ workflowId: t.String() }),
    },
  )

  .put(
    "/:workflowId/images",
    async ({ params, body }) => {
      await studioService.saveImages(params.workflowId, body.images);
      return { success: true };
    },
    {
      params: t.Object({ workflowId: t.String() }),
      body: t.Object({
        images: t.Array(
          t.Object({
            index: t.Number(),
            type: t.String(),
            url: t.String(),
            alt: t.String(),
            prompt: t.Optional(t.String()),
            afterHeading: t.Optional(t.String()),
            style: t.Optional(t.String()),
          }),
        ),
      }),
    },
  )

  .post(
    "/:workflowId/images/:index/reroll",
    async ({ params, body }) => {
      const { generateSingleImage } =
        await import("../7-publisher/image-injector");
      const result = await generateSingleImage({
        workflowId: params.workflowId,
        prompt: body.prompt,
        style: body.style ?? "isometric",
      });
      const imageIndex = Number(params.index);
      if (!Number.isInteger(imageIndex) || imageIndex < 0) {
        throw new Error(`Invalid image index: ${params.index}`);
      }
      const images = await studioService.getImages(params.workflowId);
      const idx = images?.findIndex((i) => i.index === imageIndex) ?? -1;
      const existing = idx >= 0 && images ? images[idx] : undefined;
      const updated = {
        index: imageIndex,
        type: existing?.type ?? "inline",
        url: result.url,
        alt: body.prompt,
        prompt: body.prompt,
        style: body.style ?? "isometric",
        afterHeading: existing?.afterHeading,
        status: "ready",
      };
      await studioService.updateImage(params.workflowId, imageIndex, {
        url: result.url,
        prompt: body.prompt,
        style: body.style,
      });
      return { data: updated };
    },
    {
      params: t.Object({ workflowId: t.String(), index: t.String() }),
      body: t.Object({
        prompt: t.String(),
        style: t.Optional(t.String()),
      }),
    },
  )

  .delete(
    "/:workflowId/images/:index",
    async ({ params }) => {
      const imageIndex = Number(params.index);
      if (!Number.isInteger(imageIndex) || imageIndex < 0) {
        throw new Error(`Invalid image index: ${params.index}`);
      }
      await studioService.removeImage(params.workflowId, imageIndex);
      return { success: true };
    },
    {
      params: t.Object({ workflowId: t.String(), index: t.String() }),
    },
  )

  .put(
    "/:workflowId/seo",
    async ({ params, body }) => {
      await studioService.saveSeoMetadata(params.workflowId, body);
      return { success: true };
    },
    {
      params: t.Object({ workflowId: t.String() }),
      body: t.Object({
        title: t.String(),
        metaDescription: t.String(),
        slug: t.String(),
        topicId: t.String(),
        keyTakeaways: t.Array(t.String()),
        ctaText: t.Optional(t.String()),
        ctaUrl: t.Optional(t.String()),
      }),
    },
  )

  .get(
    "/:workflowId/seo",
    async ({ params }) => {
      return { data: await studioService.getSeoMetadata(params.workflowId) };
    },
    {
      params: t.Object({ workflowId: t.String() }),
    },
  )

  .put(
    "/:workflowId/config",
    async ({ params, body }) => {
      await studioService.saveConfig(
        params.workflowId,
        body as Record<string, unknown>,
      );
      return { success: true };
    },
    {
      params: t.Object({ workflowId: t.String() }),
      body: t.Object({
        articleType: t.String(),
        targetLength: t.String(),
        tone: t.String(),
        targetAudience: t.Optional(t.String()),
        brandVoice: t.Optional(t.String()),
      }),
    },
  )

  .get(
    "/:workflowId/config",
    async ({ params }) => {
      return { data: await studioService.getConfig(params.workflowId) };
    },
    {
      params: t.Object({ workflowId: t.String() }),
    },
  )

  .put(
    "/:workflowId/claims",
    async ({ params, body }) => {
      const resolutions: ClaimResolutionRecord[] = body.claims.map(
        (c: { id: string; resolution: string; editedText?: string }) => ({
          claimId: c.id,
          resolution: c.resolution as ClaimResolutionRecord["resolution"],
          ...(c.editedText !== undefined ? { editedText: c.editedText } : {}),
        }),
      );
      await studioService.saveClaimResolutions(params.workflowId, resolutions);
      return { success: true };
    },
    {
      params: t.Object({ workflowId: t.String() }),
      body: t.Object({
        claims: t.Array(
          t.Object({
            id: t.String(),
            resolution: t.String(),
            editedText: t.Optional(t.String()),
          }),
        ),
      }),
    },
  )

  .get(
    "/:workflowId/claims",
    async ({ params }) => {
      return {
        data:
          (await studioService.getClaimResolutions(params.workflowId)) ?? [],
      };
    },
    {
      params: t.Object({ workflowId: t.String() }),
    },
  )

  .get(
    "/:workflowId/snapshot",
    async ({ params }) => {
      return { data: await studioService.getSnapshot(params.workflowId) };
    },
    {
      params: t.Object({ workflowId: t.String() }),
    },
  )

  .post(
    "/:workflowId/publish",
    async ({ params, body }) => {
      const result = await studioService.publish({
        workflowId: params.workflowId,
        content: body.content,
        seo: body.seo,
        images: body.images ?? [],
        publishMode: body.publishMode ?? "draft",
      });
      return { data: result };
    },
    {
      params: t.Object({ workflowId: t.String() }),
      body: t.Object({
        content: t.String(),
        seo: t.Object({
          title: t.String(),
          metaDescription: t.String(),
          slug: t.String(),
          topicId: t.String(),
          keyTakeaways: t.Optional(t.Array(t.String())),
          ctaText: t.Optional(t.String()),
          ctaUrl: t.Optional(t.String()),
        }),
        images: t.Optional(
          t.Array(
            t.Object({
              url: t.String(),
              alt: t.String(),
              afterHeading: t.String(),
              type: t.Union([
                t.Literal("hero"),
                t.Literal("inline"),
                t.Literal("chart"),
              ]),
            }),
          ),
        ),
        publishMode: t.Optional(
          t.Union([t.Literal("draft"), t.Literal("live")]),
        ),
      }),
    },
  );
