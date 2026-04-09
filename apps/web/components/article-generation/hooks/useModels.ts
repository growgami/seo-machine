import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/eden/client";
import { PREVIEW_MODE } from "@/lib/preview-mode";

import { MODEL_DISPLAY_NAMES, MODEL_KEYS } from "../types";

export interface ModelConfig {
  key: string;
  displayName: string;
  provider: "synthetic" | "openrouter" | "cerebras" | "google";
}

// Hardcoded fallback models (sync with backend ACTIVE_MODELS)
const FALLBACK_MODELS: ModelConfig[] = MODEL_KEYS.map((key) => ({
  key,
  displayName: MODEL_DISPLAY_NAMES[key],
  provider:
    key === "GEMINI_3_FLASH"
      ? "google"
      : key === "GPT_5_2" || key === "CLAUDE_SONNET"
        ? "openrouter"
        : key === "GLM"
          ? "cerebras"
          : "synthetic",
}));

/**
 * Fetches active models from backend API
 * Falls back to hardcoded list if API call fails
 */
export function useModels() {
  const query = useQuery({
    queryKey: ["article-models"],
    queryFn: async (): Promise<ModelConfig[]> => {
      if (PREVIEW_MODE) {
        return FALLBACK_MODELS;
      }

      try {
        const response = await api.article.models.get();

        if (response.error) {
          console.warn(
            "Failed to fetch models from API, using fallback:",
            response.error,
          );
          return FALLBACK_MODELS;
        }

        return response.data.models;
      } catch (error) {
        console.warn("Failed to fetch models from API, using fallback:", error);
        return FALLBACK_MODELS;
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    models: query.data ?? FALLBACK_MODELS,
    isLoading: query.isLoading,
    error: query.error,
    modelKeys: (query.data ?? FALLBACK_MODELS).map((m) => m.key),
    modelDisplayNames: Object.fromEntries(
      (query.data ?? FALLBACK_MODELS).map((m) => [m.key, m.displayName]),
    ) as Record<string, string>,
  };
}
