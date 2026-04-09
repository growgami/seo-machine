import type { ConnectionState } from "@seo-machine/ws/core";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

import { ArticleSettingsModal } from "./ArticleSettingsModal";
import { ConnectionDot, ConnectionStatus } from "./ConnectionStatus";
import { ContextFilesModal } from "./ContextFilesModal";

interface PageHeaderProps {
  title: string;
  workflowId: string; // Required for per-workflow context files
  connectionState: ConnectionState;
  isWorkflowRunning: boolean;
  isWorkflowComplete: boolean;
  hasMetadata: boolean; // Only show Context button if metadata has been saved
  userId: string;
  onBack: () => void;
  onStartWorkflow: () => void;
  onCancelWorkflow: () => void;
  onSettingsSave?: (selectedModelKeys: string[]) => void;
  onRetry?: () => void;
}

export function PageHeader({
  title,
  workflowId,
  connectionState,
  isWorkflowRunning,
  isWorkflowComplete,
  hasMetadata,
  userId,
  onBack,
  onStartWorkflow,
  onCancelWorkflow,
  onSettingsSave,
  onRetry,
}: PageHeaderProps) {
  return (
    <div className="py-4 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={onBack}>
            ← Back
          </Button>
          {/* Title offset to align with content area on desktop */}
          <div className="flex items-center gap-3 md:ml-[calc(8rem)]">
            <h1
              className="text-xl font-semibold text-foreground truncate max-w-md"
              title={title || "Untitled Workflow"}
            >
              {title || "Untitled Workflow"}
            </h1>
            <ConnectionDot state={connectionState} />
            {connectionState === "closed" && (
              <ConnectionStatus state={connectionState} onRetry={onRetry} />
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasMetadata && (
            <ContextFilesModal
              workflowId={workflowId}
              disabled={isWorkflowRunning}
            />
          )}
          <ArticleSettingsModal
            userId={userId}
            onSave={onSettingsSave}
            disabled={isWorkflowRunning}
          />
          {isWorkflowComplete && (
            <span className="text-sm text-green-600 font-medium">
              ✓ Complete
            </span>
          )}
          {isWorkflowRunning && (
            <Button variant="destructive" size="sm" onClick={onCancelWorkflow}>
              Cancel
            </Button>
          )}
          <Button onClick={onStartWorkflow} disabled={isWorkflowRunning}>
            {isWorkflowRunning ? (
              <>
                <Spinner className="w-4 h-4 mr-2" />
                Running...
              </>
            ) : (
              "Start Workflow"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
