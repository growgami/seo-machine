import { redis } from "bun";

import { ACTIVE_MODELS, type ModelKey } from "../4-article-writer/model";

/**
 * User-level article settings
 */
export interface ArticleSettings {
  /** Model keys to use for Step 4 (Article Writer) */
  step4Models: ModelKey[];
}

/** TTL for settings keys: 90 days */
const SETTINGS_TTL_SECONDS = 90 * 24 * 60 * 60;

const SETTINGS_KEY = (userId: string) => `article:settings:user:${userId}`;

/**
 * Default settings: all active models enabled
 */
function getDefaultSettings(): ArticleSettings {
  return {
    step4Models: [...ACTIVE_MODELS],
  };
}

export const SettingsRepository = {
  /**
   * Get user's article settings, or defaults if none exist
   * Never throws - always returns valid settings
   */
  async get(userId: string): Promise<ArticleSettings> {
    try {
      const data = await redis.get(SETTINGS_KEY(userId));

      if (data) {
        return JSON.parse(data as string) as ArticleSettings;
      }

      return getDefaultSettings();
    } catch (error) {
      // If Redis fails or JSON parsing fails, return defaults
      console.error("Error fetching settings, returning defaults:", error);
      return getDefaultSettings();
    }
  },

  /**
   * Save user's article settings
   */
  async set(userId: string, settings: ArticleSettings): Promise<void> {
    // Validate that at least one model is selected
    if (!settings.step4Models || settings.step4Models.length === 0) {
      throw new Error("At least one model must be selected");
    }

    // Filter to only include valid active models
    const validModels = settings.step4Models.filter((model) =>
      ACTIVE_MODELS.includes(model),
    );

    if (validModels.length === 0) {
      throw new Error("At least one valid model must be selected");
    }

    const sanitizedSettings: ArticleSettings = {
      step4Models: validModels,
    };

    await redis.setex(
      SETTINGS_KEY(userId),
      SETTINGS_TTL_SECONDS,
      JSON.stringify(sanitizedSettings),
    );
  },

  /**
   * Get the list of available models for settings UI
   */
  getAvailableModels(): ModelKey[] {
    return [...ACTIVE_MODELS];
  },
};
