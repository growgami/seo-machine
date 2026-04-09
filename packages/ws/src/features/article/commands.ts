import type {
  ApproveCommand,
  CommandBase,
  ConnectCommand,
  RerunCommand,
  RetryCommand,
  StopCommand,
} from "../../protocol/commands";
import type { ArticleWorkflowMetadata } from "./types";

// ─── Article-Specific Commands ──────────────────────────

/**
 * Article workflow start command with typed metadata.
 */
export interface ArticleStartCommand extends CommandBase {
  command: "start";
  metadata?: ArticleWorkflowMetadata;
}

/**
 * Union of all article workflow commands.
 */
export type ArticleCommand =
  | ConnectCommand
  | ArticleStartCommand
  | StopCommand
  | RerunCommand
  | RetryCommand
  | ApproveCommand;

/**
 * Type guard for article commands.
 */
export function isArticleCommand(data: unknown): data is ArticleCommand {
  if (typeof data !== "object" || data === null) return false;
  const cmd = data as Record<string, unknown>;
  return (
    typeof cmd.workflowId === "string" &&
    typeof cmd.command === "string" &&
    ["connect", "start", "stop", "rerun", "retry", "approve"].includes(
      cmd.command,
    )
  );
}
