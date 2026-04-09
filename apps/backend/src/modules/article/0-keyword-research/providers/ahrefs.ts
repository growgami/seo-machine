import { env } from "../../../../env";
import type { KeywordProvider, KeywordProviderResult } from "./base";

export const AhrefsKeywordProvider: KeywordProvider = {
  name: "ahrefs",

  isAvailable() {
    return Boolean(env.AHREFS_API_KEY);
  },

  async search(_topic: string, _limit = 20): Promise<KeywordProviderResult> {
    return { serpResults: [], relatedQueries: [] };
  },
};
