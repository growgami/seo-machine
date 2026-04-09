/**
 * Base interface for all commands (client → server).
 */
export interface CommandBase {
  /** Target workflow ID */
  workflowId: string;
}

/**
 * Subscribe to workflow events and get current state.
 */
export interface ConnectCommand extends CommandBase {
  command: "connect";
}

/**
 * Start or resume workflow execution.
 */
export interface StartCommand extends CommandBase {
  command: "start";
  /** Optional metadata to pass to workflow */
  metadata?: Record<string, unknown>;
}

/**
 * Stop/cancel workflow execution.
 */
export interface StopCommand extends CommandBase {
  command: "stop";
}

/**
 * Re-run from a specific step (clears downstream state).
 */
export interface RerunCommand extends CommandBase {
  command: "rerun";
  /** Hierarchical step path, e.g., "4" or "4.GPT_4O" */
  stepPath: string;
}

/**
 * Retry a specific failing step in-place (preserves sibling state).
 */
export interface RetryCommand extends CommandBase {
  command: "retry";
  /** Hierarchical step path, e.g., "4.CLAUDE_SONNET" */
  stepPath: string;
}

/**
 * Approve a paused step (e.g., after keyword selection or article review).
 */
export interface ApproveCommand extends CommandBase {
  command: "approve";
  /** Step number to approve */
  step: number;
  /** Optional data to pass (e.g., selected keyword target) */
  data?: Record<string, unknown>;
}

/**
 * Union of all base commands.
 */
export type BaseCommand =
  | ConnectCommand
  | StartCommand
  | StopCommand
  | RerunCommand
  | RetryCommand
  | ApproveCommand;

/**
 * Type guard for command validation.
 */
export function isCommand(data: unknown): data is BaseCommand {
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
