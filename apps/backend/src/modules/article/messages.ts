import type { UserModelMessage } from "ai";

import { ContextRepository } from "./context";

/**
 * User message for the AI SDK messages API
 */
interface UserMessage extends UserModelMessage {
  role: "user";
  content: Array<{ type: "text"; text: string }>;
}

interface MessageBuilderOptions {
  workflowId: string; // Required for per-workflow context files
  stepNumber: number;
  mainPrompt: string;
  precomputedData?: Record<string, string>; // e.g., { "Research Report": content }
}

/**
 * Build a user message with context files and precomputed data.
 * Used for the messages API pattern where system prompt stays separate.
 *
 * Structure:
 * - Main prompt (the step's rendered template)
 * - Precomputed data (XML-wrapped computed outputs from previous steps)
 * - Context files (user-defined + default contexts)
 */
export async function buildUserMessage(
  options: MessageBuilderOptions,
): Promise<UserMessage> {
  const { workflowId, stepNumber, mainPrompt, precomputedData = {} } = options;

  // Fetch context files for this step (global + step-specific) for this workflow
  const contextFiles = await ContextRepository.getForStep(
    workflowId,
    stepNumber,
  );

  // Build content parts array
  const contentParts: Array<{ type: "text"; text: string }> = [
    // Main prompt first
    { type: "text", text: mainPrompt },
  ];

  // Add precomputed data with XML encapsulation
  for (const [name, value] of Object.entries(precomputedData)) {
    if (value) {
      contentParts.push({
        type: "text",
        text: `<${name}>\n${value}\n</${name}>`,
      });
    }
  }

  // Add context files
  for (const file of contextFiles) {
    contentParts.push({
      type: "text",
      text: file.content,
    });
  }

  return {
    role: "user",
    content: contentParts,
  };
}

/**
 * XML tag names for precomputed data by step.
 * Used for consistent naming in context display.
 */
export const PRECOMPUTED_DATA_TAGS = {
  3: ["Research Report"], // Step 3 receives research from step 2
  4: ["Research Report", "Article Structure"], // Step 4 receives research + structure
  5: ["Article"], // Step 5 receives article from step 4
  6: ["Article"], // Step 6 receives article from step 4
} as const;
