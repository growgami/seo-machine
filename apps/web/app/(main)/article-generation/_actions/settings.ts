"use server";

import { tryCatch } from "@/lib/actions/utils";
import { api } from "@/lib/eden/client";

/**
 * Article settings schema
 */
export interface ArticleSettings {
  step4Models: string[];
}

/**
 * Model info for UI display
 */
export interface ModelInfo {
  key: string;
  displayName: string;
  provider: string;
}

const FALLBACK_MODELS: ModelInfo[] = [
  { key: "GPT_5_2", displayName: "GPT-5.2", provider: "openrouter" },
  {
    key: "CLAUDE_SONNET",
    displayName: "Claude Sonnet",
    provider: "openrouter",
  },
  { key: "GEMINI_3_FLASH", displayName: "Gemini 3 Flash", provider: "google" },
  { key: "GLM", displayName: "GLM", provider: "cerebras" },
  { key: "SYNTHETIC", displayName: "Synthetic", provider: "synthetic" },
];

/**
 * Get article settings for a user
 * Falls back to default settings if fetch fails (e.g., for older workflows)
 */
export async function getArticleSettings(
  userId: string,
): Promise<ArticleSettings> {
  return tryCatch(
    "getArticleSettings",
    async () => {
      const { data, error } = await api.article.settings.get({
        query: { userId },
      });

      if (error) {
        console.warn(
          "Failed to fetch article settings, using defaults:",
          error,
        );
        // Return default settings instead of throwing to allow older workflows to load
        return await getDefaultSettings();
      }

      return data as ArticleSettings;
    },
    { userId },
  );
}

/**
 * Get default article settings
 * Used as fallback when settings cannot be fetched
 * Fetches all available models from the backend to use as defaults
 */
async function getDefaultSettings(): Promise<ArticleSettings> {
  try {
    const models = await getAvailableModels();
    // Return only the first 2 models as safe defaults, not all
    return {
      step4Models: models.slice(0, 2).map((m) => m.key),
    };
  } catch {
    // If models fetch also fails, return minimal safe default
    return { step4Models: [] };
  }
}

/**
 * Update article settings for a user
 */
export async function updateArticleSettings(
  userId: string,
  settings: ArticleSettings,
): Promise<void> {
  return tryCatch(
    "updateArticleSettings",
    async () => {
      const { error } = await api.article.settings.put(settings, {
        query: { userId },
      });

      if (error) {
        throw new Error("Failed to update article settings");
      }
    },
    { userId },
  );
}

/**
 * Get available models for step 4
 */
export async function getAvailableModels(): Promise<ModelInfo[]> {
  return tryCatch("getAvailableModels", async () => {
    const { data, error } = await api.article.models.get();

    if (error) {
      console.warn("Failed to fetch available models, using fallback:", error);
      return FALLBACK_MODELS;
    }

    const models = data?.models ?? [];
    return models.length > 0 ? models : FALLBACK_MODELS;
  });
}
