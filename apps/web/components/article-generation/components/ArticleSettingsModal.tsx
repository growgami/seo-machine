"use client";

import type {
  ArticleSettings,
  ModelInfo,
} from "@/app/(main)/article-generation/_actions/settings";
import { Settings01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  getArticleSettings,
  getAvailableModels,
  updateArticleSettings,
} from "@/app/(main)/article-generation/_actions/settings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ArticleSettingsModalProps {
  userId: string;
  /** Callback fired after settings are successfully saved, with the new selected model keys */
  onSave?: (selectedModelKeys: string[]) => void;
  /** Disable settings access (e.g., while workflow is running) */
  disabled?: boolean;
}

export function ArticleSettingsModal({
  userId,
  onSave,
  disabled = false,
}: ArticleSettingsModalProps) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Available models from backend
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);

  // Selected models (local state during editing)
  const [selectedModels, setSelectedModels] = useState<Set<string>>(new Set());

  // Track if we have unsaved changes
  const [originalSelection, setOriginalSelection] = useState<Set<string>>(
    new Set(),
  );

  const hasChanges = !setsAreEqual(selectedModels, originalSelection);
  const hasAtLeastOneSelected = selectedModels.size > 0;

  // Load settings when modal opens
  useEffect(() => {
    if (open) {
      loadSettings();
    }
  }, [open, userId]);

  async function loadSettings() {
    setIsLoading(true);
    try {
      const [models, settings] = await Promise.all([
        getAvailableModels(),
        getArticleSettings(userId),
      ]);

      setAvailableModels(models);

      const selected = new Set(settings.step4Models);
      setSelectedModels(selected);
      setOriginalSelection(new Set(selected));
    } catch (error) {
      console.error("Failed to load settings:", error);
      toast.error("Failed to load settings");
    } finally {
      setIsLoading(false);
    }
  }

  function handleModelToggle(modelKey: string, checked: boolean) {
    setSelectedModels((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(modelKey);
      } else {
        next.delete(modelKey);
      }
      return next;
    });
  }

  function handleSelectAll() {
    setSelectedModels(new Set(availableModels.map((m) => m.key)));
  }

  function handleSelectNone() {
    setSelectedModels(new Set());
  }

  async function handleSave() {
    if (!hasAtLeastOneSelected) {
      toast.error("At least one model must be selected");
      return;
    }

    setIsSaving(true);
    try {
      const settings: ArticleSettings = {
        step4Models: Array.from(selectedModels),
      };

      await updateArticleSettings(userId, settings);
      setOriginalSelection(new Set(selectedModels));
      toast.success("Settings saved");
      onSave?.(settings.step4Models);
      setOpen(false);
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancel() {
    // Revert to original selection
    setSelectedModels(new Set(originalSelection));
    setOpen(false);
  }

  // Group models by provider for visual organization
  const modelsByProvider = availableModels.reduce(
    (acc, model) => {
      if (!acc[model.provider]) {
        acc[model.provider] = [];
      }
      acc[model.provider].push(model);
      return acc;
    },
    {} as Record<string, ModelInfo[]>,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => !disabled && setOpen(newOpen)}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              disabled={disabled}
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Article Generation Settings"
                  disabled={disabled}
                >
                  <HugeiconsIcon icon={Settings01Icon} size={18} />
                </Button>
              }
            />
          }
        />
        <TooltipContent>
          {disabled
            ? "Settings unavailable while workflow is running"
            : "Article Generation Settings"}
        </TooltipContent>
      </Tooltip>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Article Generation Settings</DialogTitle>
          <DialogDescription>
            Select which models to use for parallel article generation in Step
            4.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-2">
            {/* Quick actions */}
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Quick:</span>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-primary hover:underline underline-offset-2"
              >
                Select all
              </button>
              <span className="text-muted-foreground">·</span>
              <button
                type="button"
                onClick={handleSelectNone}
                className="text-primary hover:underline underline-offset-2"
              >
                Select none
              </button>
            </div>

            {/* Models grouped by provider */}
            <div className="flex flex-col gap-4 max-h-80 overflow-y-auto pr-1">
              {Object.entries(modelsByProvider).map(([provider, models]) => (
                <div key={provider} className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {provider}
                  </span>
                  <div className="flex flex-col gap-1">
                    {models.map((model) => (
                      <button
                        type="button"
                        key={model.key}
                        tabIndex={0}
                        className="flex items-center gap-3 rounded-lg border border-transparent hover:border-border hover:bg-muted/30 p-2 transition-colors cursor-pointer text-left w-full"
                        onClick={() =>
                          handleModelToggle(
                            model.key,
                            !selectedModels.has(model.key),
                          )
                        }
                      >
                        <Checkbox
                          checked={selectedModels.has(model.key)}
                          onCheckedChange={(checked) =>
                            handleModelToggle(model.key, checked === true)
                          }
                        />
                        <span className="text-sm">{model.displayName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Selection count */}
            <div className="text-sm text-muted-foreground border-t pt-3">
              {selectedModels.size} of {availableModels.length} models selected
              {!hasAtLeastOneSelected && (
                <span className="text-destructive ml-2">
                  (at least 1 required)
                </span>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || !hasAtLeastOneSelected || !hasChanges}
          >
            {isSaving ? (
              <>
                <Spinner className="w-4 h-4 mr-2" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Helper to compare two sets for equality */
function setsAreEqual<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}
