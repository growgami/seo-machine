import { env } from "../../../../env";
import type { KeywordProvider, KeywordProviderResult } from "./base";

export const MozKeywordProvider: KeywordProvider = {
  name: "moz",

  isAvailable() {
    return Boolean(env.MOZ_API_KEY);
  },

  async search(_topic: string, _limit = 20): Promise<KeywordProviderResult> {
    return { serpResults: [], relatedQueries: [] };
  },
};
