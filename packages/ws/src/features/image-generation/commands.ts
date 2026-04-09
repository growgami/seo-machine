import type {
  CommandBase,
  ConnectCommand,
  StopCommand,
} from "../../protocol/commands";
import type { ImageGenerationWorkflowMetadata } from "./types";

// ─── Image Generation Commands ──────────────────────────

/**
 * Image generation workflow start command with typed metadata.
 */
export interface ImageGenerationStartCommand extends CommandBase {
  command: "start";
  metadata?: ImageGenerationWorkflowMetadata;
}

/**
 * Union of all image generation workflow commands.
 */
export type ImageGenerationCommand =
  | ConnectCommand
  | ImageGenerationStartCommand
  | StopCommand;

/**
 * Type guard for image generation commands.
 */
export function isImageGenerationCommand(
  data: unknown,
): data is ImageGenerationCommand {
  if (typeof data !== "object" || data === null) return false;
  const cmd = data as Record<string, unknown>;
  return (
    typeof cmd.workflowId === "string" &&
    typeof cmd.command === "string" &&
    ["connect", "start", "stop"].includes(cmd.command)
  );
}
