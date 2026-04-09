import { env } from "../../../../env";
import type { KeywordProvider, KeywordProviderResult } from "./base";

export const SemrushKeywordProvider: KeywordProvider = {
  name: "semrush",

  isAvailable() {
    return Boolean(env.SEMRUSH_API_KEY);
  },

  async search(_topic: string, _limit = 20): Promise<KeywordProviderResult> {
    return { serpResults: [], relatedQueries: [] };
  },
};
