import Elysia, { t } from "elysia";

import { KeywordResearchService } from "../article/0-keyword-research/service";

export const keywordResearchController = new Elysia({
  prefix: "/keyword-research",
}).post(
  "/",
  async ({ body }) => {
    return KeywordResearchService.run(body.topic);
  },
  {
    body: t.Object({
      topic: t.String({ minLength: 1 }),
    }),
  },
);
