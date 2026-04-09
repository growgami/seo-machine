import { createCerebras } from "@ai-sdk/cerebras";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

import { env } from "../env";
import {
  DEFAULT_MODEL_KEY,
  MODELS,
  ModelKey,
  type ProviderType,
} from "./consts";

// Provider instances
export const providers = {
  synthetic: createOpenAICompatible({
    name: "synthetic",
    baseURL: "https://api.synthetic.new/openai/v1",
    apiKey: env.SYNTHETIC_OPENAI_API_KEY,
  }),

  openrouter: createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: env.OPENROUTER_API_KEY,
    headers: {
      "HTTP-Referer": process.env.OPENROUTER_REFERER ?? "https://example.com",
      "X-Title": process.env.OPENROUTER_TITLE ?? "SEO Machine",
    },
  }),

  cerebras: createCerebras({
    apiKey: env.CEREBRAS_API_KEY,
  }),

  google: createGoogleGenerativeAI({
    apiKey: env.GOOGLE_AI_STUDIO_KEY,
  }),
} as const;

const PROVIDER_ENV_KEYS: Record<ProviderType, string> = {
  synthetic: "SYNTHETIC_OPENAI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  cerebras: "CEREBRAS_API_KEY",
  google: "GOOGLE_AI_STUDIO_KEY",
};

export function getProvider(providerType: ProviderType) {
  const envKey = PROVIDER_ENV_KEYS[providerType];
  const apiKey = env[envKey as keyof typeof env] as string | undefined;
  if (!apiKey) {
    throw new Error(
      `Provider "${providerType}" is not configured — set ${envKey} env var`,
    );
  }
  return providers[providerType];
}

export const getModel = ({
  modelKey = DEFAULT_MODEL_KEY,
}: {
  modelKey?: ModelKey;
} = {}) => {
  const modelConfig = MODELS[modelKey];
  const provider = getProvider(modelConfig.provider);
  return provider(modelConfig.id);
};
