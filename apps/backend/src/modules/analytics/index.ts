import Elysia, { t } from "elysia";
import { AnalyticsService } from "./service";

export const analyticsController = new Elysia({ prefix: "/analytics" })
  .get(
    "/article/:slug",
    async ({ params, query }) => {
      const dateRange =
        query.start && query.end
          ? { start: query.start, end: query.end }
          : undefined;
      return AnalyticsService.getArticleMetrics(params.slug, dateRange);
    },
    {
      params: t.Object({ slug: t.String() }),
      query: t.Object({
        start: t.Optional(t.String()),
        end: t.Optional(t.String()),
      }),
    },
  )
  .get(
    "/dashboard",
    async ({ query }) => {
      const dateRange =
        query.start && query.end
          ? { start: query.start, end: query.end }
          : undefined;
      return AnalyticsService.getDashboard(dateRange);
    },
    {
      query: t.Object({
        start: t.Optional(t.String()),
        end: t.Optional(t.String()),
      }),
    },
  );
