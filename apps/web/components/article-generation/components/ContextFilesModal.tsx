"use client";

import {
  Delete01Icon,
  Edit01Icon,
  Files01Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  type ContextFile,
  createContextFile,
  deleteContextFile,
  getGlobalContextFiles,
  getStepContextFiles,
  updateContextFile,
} from "@/app/(main)/article-generation/_actions/context";
import {
  getPromptsForStep,
  type StepPrompt,
  updatePrompt,
} from "@/app/(main)/article-generation/_actions/prompts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Steps that support context files (excludes step 2 - Researcher)
const CONTEXT_STEPS = [1, 3, 4, 5, 6] as const;

// Precomputed data indicators per step
// immediate: true means data is available once metadata is saved
// immediate: false means data requires workflow to run
interface PrecomputedDataItem {
  name: string;
  immediate: boolean;
}
const PRECOMPUTED_DATA: Record<number, PrecomputedDataItem[]> = {
  // Step 1: Article Data is now a regular editable context file, not precomputed
  3: [{ name: "Research Report", immediate: false }],
  4: [
    { name: "Research Report", immediate: false },
    { name: "Article Structure", immediate: false },
  ],
  5: [{ name: "Article", immediate: false }],
  6: [{ name: "Article", immediate: false }],
};

interface ContextFilesModalProps {
  workflowId: string; // Required for per-workflow context files
  disabled?: boolean;
}

export function ContextFilesModal({
  workflowId,
  disabled = false,
}: ContextFilesModalProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"global" | string>("global");
  const [isLoading, setIsLoading] = useState(false);

  // Files state
  const [globalFiles, setGlobalFiles] = useState<ContextFile[]>([]);
  const [stepFiles, setStepFiles] = useState<Record<number, ContextFile[]>>({});

  // Prompts state (per-step)
  const [stepPrompts, setStepPrompts] = useState<Record<number, StepPrompt[]>>(
    {},
  );

  // Edit state (used for both context files and prompts)
  const [editingFile, setEditingFile] = useState<ContextFile | null>(null);
  const [editingPrompt, setEditingPrompt] = useState<{
    step: number;
    prompt: StepPrompt;
  } | null>(null);
  const [editName, setEditName] = useState("");
  const [editContent, setEditContent] = useState("");

  // New file state
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newContent, setNewContent] = useState("");

  // Load files and prompts when modal opens
  const loadFiles = useCallback(async () => {
    setIsLoading(true);
    try {
      // Load global files
      const global = await getGlobalContextFiles(workflowId);
      setGlobalFiles(global);

      // Load step-specific files and prompts for all steps
      const stepData: Record<number, ContextFile[]> = {};
      const promptsData: Record<number, StepPrompt[]> = {};

      for (const step of CONTEXT_STEPS) {
        stepData[step] = await getStepContextFiles(workflowId, step);
        promptsData[step] = await getPromptsForStep(workflowId, step);
      }

      setStepFiles(stepData);
      setStepPrompts(promptsData);
    } catch (error) {
      console.error("Failed to load context files:", error);
      toast.error("Failed to load context files");
    } finally {
      setIsLoading(false);
    }
  }, [workflowId]);

  useEffect(() => {
    if (open) {
      loadFiles();
    }
  }, [open, loadFiles]);

  // Get current scope from active tab
  const getCurrentScope = (): "global" | number => {
    if (activeTab === "global") return "global";
    return parseInt(activeTab, 10);
  };

  // Get files for current tab
  const getCurrentFiles = (): ContextFile[] => {
    if (activeTab === "global") return globalFiles;
    const step = parseInt(activeTab, 10);
    return stepFiles[step] || [];
  };

  // Handle save edit
  async function handleSaveEdit() {
    if (!editingFile) return;

    try {
      await updateContextFile({
        workflowId,
        scope: editingFile.scope,
        id: editingFile.id,
        name: editName,
        content: editContent,
      });
      toast.success("Context file updated");
      setEditingFile(null);
      loadFiles();
    } catch (error) {
      console.error("Failed to update:", error);
      toast.error("Failed to update context file");
    }
  }

  // Handle add new
  async function handleAddNew() {
    if (!newName.trim() || !newContent.trim()) {
      toast.error("Name and content are required");
      return;
    }

    try {
      await createContextFile({
        workflowId,
        name: newName,
        content: newContent,
        scope: getCurrentScope(),
      });
      toast.success("Context file created");
      setIsAddingNew(false);
      setNewName("");
      setNewContent("");
      loadFiles();
    } catch (error) {
      console.error("Failed to create:", error);
      toast.error("Failed to create context file");
    }
  }

  // Handle delete
  async function handleDelete(file: ContextFile) {
    if (file.isDefault) {
      toast.error("Cannot delete default context files");
      return;
    }

    if (
      !confirm(
        "Are you sure you want to delete this context file? This cannot be undone.",
      )
    ) {
      return;
    }

    try {
      await deleteContextFile(workflowId, file.scope, file.id);
      toast.success("Context file deleted");
      loadFiles();
    } catch (error) {
      console.error("Failed to delete:", error);
      toast.error("Failed to delete context file");
    }
  }

  function startEdit(file: ContextFile) {
    setEditingFile(file);
    setEditingPrompt(null);
    setEditName(file.name);
    setEditContent(file.content);
  }

  function startPromptEdit(step: number, prompt: StepPrompt) {
    setEditingPrompt({ step, prompt });
    setEditingFile(null);
    setEditName(prompt.name);
    setEditContent(prompt.content);
  }

  // Handle save prompt edit
  async function handleSavePromptEdit() {
    if (!editingPrompt) return;

    try {
      await updatePrompt({
        workflowId,
        stepNumber: editingPrompt.step,
        variant: editingPrompt.prompt.variant,
        template: editContent,
      });
      toast.success("System prompt updated");
      setEditingPrompt(null);
      loadFiles();
    } catch (error) {
      console.error("Failed to update prompt:", error);
      toast.error("Failed to update system prompt");
    }
  }

  // Get prompts for current step
  const getCurrentPrompts = (): StepPrompt[] => {
    if (activeTab === "global") return [];
    const step = parseInt(activeTab, 10);
    return stepPrompts[step] || [];
  };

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
                  size="sm"
                  aria-label="Context Files"
                  disabled={disabled}
                >
                  <HugeiconsIcon
                    icon={Files01Icon}
                    size={18}
                    className="mr-2"
                  />
                  Context
                </Button>
              }
            />
          }
        />
        <TooltipContent>
          {disabled
            ? "Context unavailable while workflow is running"
            : "Manage context files for AI prompts"}
        </TooltipContent>
      </Tooltip>

      <DialogContent className="sm:max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Context Files</DialogTitle>
          <DialogDescription>
            Add markdown files to provide additional context for AI prompts.
            Global files apply to all steps except Researcher.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="w-full grid grid-cols-6 mb-4">
              <TabsTrigger value="global">All Steps</TabsTrigger>
              {CONTEXT_STEPS.map((step) => (
                <TabsTrigger key={step} value={String(step)}>
                  Step {step}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* Tab Content for each scope */}
            {["global", ...CONTEXT_STEPS.map(String)].map((tabValue) => (
              <TabsContent key={tabValue} value={tabValue} className="mt-0">
                <ScrollArea className="h-[400px] pr-4">
                  <div className="flex flex-col gap-4">
                    {/* Show precomputed data indicator for step tabs */}
                    {tabValue !== "global" &&
                      PRECOMPUTED_DATA[parseInt(tabValue, 10)] && (
                        <div className="p-3 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30">
                          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                            Computed Data (read-only)
                          </div>
                          {PRECOMPUTED_DATA[parseInt(tabValue, 10)].map(
                            (item) => (
                              <div
                                key={item.name}
                                className="flex items-center gap-2 text-sm text-muted-foreground"
                              >
                                <span>{item.immediate ? "📋" : "📊"}</span>
                                <span>{item.name}</span>
                                <span className="text-xs italic">
                                  —{" "}
                                  {item.immediate
                                    ? "Available from saved metadata"
                                    : "Computed when workflow runs"}
                                </span>
                              </div>
                            ),
                          )}
                        </div>
                      )}

                    {/* Context files list */}
                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {tabValue === "global"
                        ? "Global Context Files"
                        : `Step ${tabValue} Context Files`}
                    </div>

                    {getCurrentFiles().length === 0 && !isAddingNew ? (
                      <div className="text-sm text-muted-foreground italic py-4">
                        No context files yet. Add one below.
                      </div>
                    ) : (
                      getCurrentFiles().map((file) => (
                        <div
                          key={file.id}
                          className="p-3 rounded-lg border bg-card"
                        >
                          {editingFile?.id === file.id ? (
                            // Edit mode
                            <div className="flex flex-col gap-3">
                              <Input
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                placeholder="File name"
                                className="text-sm"
                              />
                              <Textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                placeholder="Markdown content..."
                                className="font-mono text-xs min-h-[150px]"
                              />
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setEditingFile(null)}
                                >
                                  Cancel
                                </Button>
                                <Button size="sm" onClick={handleSaveEdit}>
                                  Save
                                </Button>
                              </div>
                            </div>
                          ) : (
                            // View mode
                            <div className="flex items-start justify-between">
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">
                                    {file.name}
                                  </span>
                                  {file.isDefault && (
                                    <span className="text-xs text-muted-foreground px-1.5 py-0.5 bg-muted rounded">
                                      default
                                    </span>
                                  )}
                                </div>
                                <pre className="text-xs text-muted-foreground font-mono whitespace-pre-wrap line-clamp-3">
                                  {file.content.substring(0, 200)}...
                                </pre>
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => startEdit(file)}
                                >
                                  <HugeiconsIcon icon={Edit01Icon} size={16} />
                                </Button>
                                {!file.isDefault && (
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => handleDelete(file)}
                                  >
                                    <HugeiconsIcon
                                      icon={Delete01Icon}
                                      size={16}
                                    />
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    )}

                    {/* Add new file form */}
                    {isAddingNew ? (
                      <div className="p-3 rounded-lg border border-dashed bg-muted/30 flex flex-col gap-3">
                        <Input
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="File name (e.g., brand-guidelines.md)"
                          className="text-sm"
                        />
                        <Textarea
                          value={newContent}
                          onChange={(e) => setNewContent(e.target.value)}
                          placeholder="Enter markdown content..."
                          className="font-mono text-xs min-h-[150px]"
                        />
                        <div className="flex gap-2 justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setIsAddingNew(false);
                              setNewName("");
                              setNewContent("");
                            }}
                          >
                            Cancel
                          </Button>
                          <Button size="sm" onClick={handleAddNew}>
                            Add File
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => setIsAddingNew(true)}
                      >
                        <HugeiconsIcon
                          icon={PlusSignIcon}
                          size={16}
                          className="mr-2"
                        />
                        Add Context File
                      </Button>
                    )}

                    {/* System Prompts section (only for step tabs, not global) */}
                    {activeTab !== "global" &&
                      getCurrentPrompts().length > 0 && (
                        <div className="mt-6 pt-4 border-t">
                          <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                            System Prompts
                            <Badge variant="secondary" className="text-[10px]">
                              LLM Instructions
                            </Badge>
                          </h4>
                          <div className="flex flex-col gap-3">
                            {getCurrentPrompts().map((prompt) => {
                              const step = parseInt(activeTab, 10);
                              const isEditing =
                                editingPrompt?.step === step &&
                                editingPrompt?.prompt.variant ===
                                  prompt.variant;

                              return (
                                <div
                                  key={prompt.variant}
                                  className="p-3 rounded-lg border bg-card"
                                >
                                  {isEditing ? (
                                    <div className="flex flex-col gap-3">
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium">
                                          {prompt.name}
                                        </span>
                                        <Badge
                                          variant="outline"
                                          className="text-[10px]"
                                        >
                                          System Prompt
                                        </Badge>
                                      </div>
                                      <Textarea
                                        value={editContent}
                                        onChange={(e) =>
                                          setEditContent(e.target.value)
                                        }
                                        placeholder="System prompt content..."
                                        className="font-mono text-xs min-h-[200px]"
                                      />
                                      <div className="flex gap-2 justify-end">
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => setEditingPrompt(null)}
                                        >
                                          Cancel
                                        </Button>
                                        <Button
                                          size="sm"
                                          onClick={handleSavePromptEdit}
                                        >
                                          Save
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex items-start justify-between">
                                      <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-2">
                                          <span className="font-medium text-sm">
                                            {prompt.name}
                                          </span>
                                          <Badge
                                            variant="outline"
                                            className="text-[10px]"
                                          >
                                            System Prompt
                                          </Badge>
                                        </div>
                                        <pre className="text-xs text-muted-foreground font-mono whitespace-pre-wrap line-clamp-3">
                                          {prompt.content.substring(0, 200)}...
                                        </pre>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() =>
                                          startPromptEdit(step, prompt)
                                        }
                                      >
                                        <HugeiconsIcon
                                          icon={Edit01Icon}
                                          size={14}
                                        />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                </ScrollArea>
              </TabsContent>
            ))}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
