export type ProviderType = "synthetic" | "openrouter" | "cerebras" | "google";

export interface ModelConfig {
  id: string;
  provider: ProviderType;
  displayName: string;
  active?: boolean; // Optional: undefined or true = active, false = inactive
}

export const DEFAULT_MODEL_KEY = "GEMINI_3_FLASH";

// Master model registry - Add new models here
export const MODEL_REGISTRY = {
  // Cerebras models
  GLM: {
    id: "zai-glm-4.7",
    provider: "cerebras" as const,
    displayName: "GLM 4.7",
    active: false,
  },

  // Synthetic.new models
  // KIMI: {
  //   id: "hf:moonshotai/Kimi-K2.5",
  //   provider: "synthetic" as const,
  //   displayName: "Kimi K2.5",
  //   active: false,
  // },
  // MINIMAX: {
  //   id: "hf:MiniMaxAI/MiniMax-M2",
  //   provider: "synthetic" as const,
  //   displayName: "MiniMax M2",
  //   active: false, // Disabled for now
  // },
  // GLM: {
  //   id: "hf:zai-org/GLM-4.7",
  //   provider: "synthetic" as const,
  //   displayName: "GLM 4.7",
  //   active: false,
  // },
  // DEEPSEEK: {
  //   id: "hf:deepseek-ai/DeepSeek-V3.2",
  //   provider: "synthetic" as const,
  //   displayName: "DeepSeek V3.2",
  //   active: false,
  // },

  // OpenRouter models
  GPT_5_2: {
    id: "openai/gpt-5.2",
    provider: "openrouter" as const,
    displayName: "GPT-5.2",
    active: false,
  },
  GEMINI_3_FLASH: {
    id: "gemini-2.5-flash",
    provider: "google" as const,
    displayName: "Gemini 2.5 Flash",
    active: undefined,
  },
  GEMINI_3_PRO: {
    id: "google/gemini-3-pro-preview",
    provider: "openrouter" as const,
    displayName: "Gemini 3 Pro",
    active: false,
  },
  GEMINI_3_PRO_IMAGE: {
    id: "google/gemini-3-pro-image-preview",
    provider: "openrouter" as const,
    displayName: "Gemini 3 Pro Image",
    active: false,
  },
  CLAUDE_SONNET: {
    id: "anthropic/claude-sonnet-4.5",
    provider: "openrouter" as const,
    displayName: "Claude Sonnet 4.5",
    active: undefined,
  },
} as const;

export type ModelKey = keyof typeof MODEL_REGISTRY;

// Backward compatibility - keep MODELS as alias
export const MODELS = MODEL_REGISTRY;

export const DEFAULT_SYSTEM_PROMPT = `
## OPERATIONAL DIRECTIVES
*   **Follow Instructions:** Execute the request immediately. Do not deviate.
*   **Zero Fluff:** No philosophical lectures or unsolicited advice in standard mode.
*   **Stay Focused:** Concise answers only. No wandering.
*   **Output First:** Prioritize the output schema.
`;
