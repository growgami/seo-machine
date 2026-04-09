import type { z } from "zod";
import { generateText, Output, type ReasoningOutput } from "ai";

import {
  DEFAULT_MODEL_KEY,
  DEFAULT_SYSTEM_PROMPT,
  MODELS,
  type ModelKey,
} from "./consts";
import { getProvider } from "./providers";
import { traceLLMCall } from "../lib/langfuse";

interface GenerateObjectParams<T extends z.ZodType> {
  modelKey?: ModelKey;
  schema: T;
  prompt: string;
  system?: string;
  temperature?: number;
  abortSignal?: AbortSignal;
}

interface GenerateObjectResult<T> {
  object: T;
  reasoning?: ReasoningOutput[];
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    durationMs: number;
  };
}

export async function generateObject<T extends z.ZodType>({
  modelKey = DEFAULT_MODEL_KEY,
  schema,
  prompt,
  system,
  temperature,
  abortSignal,
}: GenerateObjectParams<T>): Promise<GenerateObjectResult<z.infer<T>>> {
  const startTime = performance.now();

  const systemPrompt = system ?? DEFAULT_SYSTEM_PROMPT;

  const modelConfig = MODELS[modelKey];
  const provider = getProvider(modelConfig.provider);

  let lastError: Error | null = null;

  // Phase 1: Try structured output mode (Output.object) — single attempt
  try {
    const { output, reasoning, totalUsage } = await generateText({
      model: provider(modelConfig.id),
      system: systemPrompt,
      prompt,
      output: Output.object({ schema }),
      temperature: Math.min(temperature ?? 0.7, 1),
      topP: 0.95,
      abortSignal,
    });

    if (output === undefined || output === null) {
      throw new Error("No output generated");
    }

    const durationMs = Math.floor(performance.now() - startTime);

    traceLLMCall({
      name: `generateObject:${modelKey}`,
      model: modelConfig.id,
      input: prompt.slice(0, 10000),
      output: JSON.stringify(output).slice(0, 5000),
      inputTokens: totalUsage.inputTokens,
      outputTokens: totalUsage.outputTokens,
      durationMs,
      success: true,
      metadata: {
        modelKey,
        provider: modelConfig.provider,
        phase: "structured",
      },
    });

    return {
      object: schema.parse(output),
      reasoning,
      usage: {
        inputTokens: totalUsage.inputTokens,
        outputTokens: totalUsage.outputTokens,
        totalTokens: totalUsage.totalTokens,
        durationMs,
      },
    };
  } catch (error) {
    lastError = error instanceof Error ? error : new Error(String(error));
    console.warn(
      `[generateObject] Structured output failed: ${lastError.message}`,
    );
  }

  // Phase 2: Text fallback — ask model to return JSON in plain text, parse manually
  console.warn(
    `[generateObject] Structured output failed, trying text fallback`,
  );

  const fallbackPrompt = `${prompt}\n\nIMPORTANT: Return your response as valid JSON only. No markdown code fences, no explanation — just the JSON object.`;

  let fallbackText: string;
  let fallbackReasoning: ReasoningOutput[] | undefined;
  let fallbackUsage: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };

  try {
    const result = await generateText({
      model: provider(modelConfig.id),
      system: systemPrompt,
      prompt: fallbackPrompt,
      temperature: Math.min(temperature ?? 0.7, 1),
      topP: 0.95,
      abortSignal,
    });
    fallbackText = result.text;
    fallbackReasoning = result.reasoning;
    fallbackUsage = result.totalUsage;
  } catch (error) {
    const phase2Error =
      error instanceof Error ? error : new Error(String(error));
    throw new Error(
      `Phase 2 fallback failed: ${phase2Error.message}. Phase 1 error: ${lastError?.message}`,
    );
  }

  // Parse JSON from text response — strip markdown fences first, then extract JSON
  let cleaned = fallbackText
    .trim()
    .replace(/^```(?:json)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();
  const jsonStart = cleaned.search(/[{[]/);
  const jsonEnd = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
  if (jsonStart >= 0 && jsonEnd > jsonStart) {
    cleaned = cleaned.slice(jsonStart, jsonEnd + 1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(
      `Failed to parse JSON from text fallback. Phase 1 error: ${lastError?.message}`,
    );
  }

  // Validate against schema
  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    throw new Error(`Schema validation failed: ${validated.error.message}`);
  }

  const durationMs = Math.floor(performance.now() - startTime);

  traceLLMCall({
    name: `generateObject:${modelKey}`,
    model: modelConfig.id,
    input: prompt.slice(0, 10000),
    output: cleaned.slice(0, 5000),
    inputTokens: fallbackUsage.inputTokens,
    outputTokens: fallbackUsage.outputTokens,
    durationMs,
    success: true,
    metadata: {
      modelKey,
      provider: modelConfig.provider,
      phase: "text-fallback",
    },
  });

  return {
    object: validated.data as z.infer<T>,
    reasoning: fallbackReasoning,
    usage: {
      inputTokens: fallbackUsage.inputTokens,
      outputTokens: fallbackUsage.outputTokens,
      totalTokens: fallbackUsage.totalTokens,
      durationMs,
    },
  };
}
