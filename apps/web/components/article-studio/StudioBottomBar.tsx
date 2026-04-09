"use client";

import { useState } from "react";
import { useStudioStore } from "@/stores/studio-store";
import { useWorkflowStore } from "@/stores/workflow-store";
import { getPublishSummary } from "./selectors";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-fetch";

interface StudioBottomBarProps {
  workflowId: string;
}

export function StudioBottomBar({ workflowId }: StudioBottomBarProps) {
  const {
    activeSection,
    hasUnsavedChanges,
    claims,
    publishStatus,
    originalContent,
    editedContent,
    images,
    seoMetadata,
    unlockSection,
    setActiveSection,
    setPublishStatus,
    setContentfulUrl,
  } = useStudioStore();
  const { stepStatuses } = useWorkflowStore();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  if (activeSection === "config") return null;

  const handleApproveKeywords = async () => {
    setIsApproving(true);
    try {
      const stepData = useWorkflowStore.getState().stepData;
      const kwData = stepData["keyword-research"] as
        | { selectedTarget?: unknown; targets?: unknown[] }
        | undefined;
      const selectedTarget = kwData?.selectedTarget ?? kwData?.targets?.[0];
      const res = await apiFetch(`/article/pipeline/${workflowId}/approve`, {
        method: "POST",
        body: JSON.stringify({ step: 0, target: selectedTarget }),
      });
      if (!res.ok) throw new Error(`Approve failed: ${res.status}`);
    } catch {
      toast.error("Failed to approve keywords. Please try again.");
      return;
    } finally {
      setIsApproving(false);
    }
    unlockSection("comparison");
    setActiveSection("comparison");
  };

  const handlePublish = async (live: boolean) => {
    const state = useStudioStore.getState();
    const content = state.editedContent ?? state.originalContent ?? "";
    if (!content) {
      toast.error("Cannot publish: article content is empty");
      return;
    }

    // Readiness validation
    const blockers: string[] = [];
    if (!state.seoMetadata.title?.trim())
      blockers.push("SEO title is required");
    if (!state.seoMetadata.slug?.trim()) blockers.push("SEO slug is required");
    if (!state.seoMetadata.metaDescription?.trim())
      blockers.push("Meta description is required");
    if (blockers.length > 0) {
      for (const b of blockers) toast.error(b);
      return;
    }

    setPublishStatus("publishing");
    try {
      const res = await apiFetch(`/article/studio/${workflowId}/publish`, {
        method: "POST",
        body: JSON.stringify({
          content,
          seo: {
            title: state.seoMetadata.title,
            metaDescription: state.seoMetadata.metaDescription,
            slug: state.seoMetadata.slug,
            topicId: state.seoMetadata.topicId,
            keyTakeaways: state.seoMetadata.keyTakeaways,
            ctaText: state.seoMetadata.ctaText,
            ctaUrl: state.seoMetadata.ctaUrl,
          },
          images: state.images.map((img) => ({
            url: img.url,
            alt: img.alt,
            afterHeading: img.afterHeading,
            type: img.type,
          })),
          publishMode: live ? "live" : "draft",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message ?? "Publish failed");
      }
      const data = await res.json();
      setContentfulUrl(data.data?.editorUrl ?? "");
      setPublishStatus("published");
      toast.success(
        live ? "Published live to Contentful" : "Draft created in Contentful",
      );
    } catch (e) {
      setPublishStatus("error");
      toast.error(
        e instanceof Error ? e.message : "Publish failed — check backend logs",
      );
    }
  };

  const allClaimsReviewed =
    claims.length > 0 && claims.every((c) => c.resolution !== "pending");
  const winnerSelected = originalContent !== null;
  const pendingClaimsCount = claims.filter(
    (c) => c.resolution === "pending",
  ).length;

  // Publish readiness via pure selector
  const publishSummary = getPublishSummary({
    content: editedContent ?? originalContent,
    images,
    claims,
    seoMetadata,
    stepStatuses,
  });
  const publishReady = publishSummary.canPublish;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--studio-border)]"
      style={{ background: "var(--studio-surface)" }}
    >
      <div className="px-6 py-3 flex items-center justify-between">
        {activeSection === "keywords" && (
          <Button
            onClick={handleApproveKeywords}
            disabled={isApproving}
            className="ml-auto transition-colors duration-150"
          >
            {isApproving ? "Approving..." : "Approve & Continue"}
          </Button>
        )}

        {activeSection === "comparison" && (
          <>
            <span className="text-sm text-muted-foreground">
              {winnerSelected
                ? "Winner selected"
                : "Select a winner to continue"}
            </span>
            <Button
              onClick={() => {
                unlockSection("editor");
                setActiveSection("editor");
              }}
              disabled={!winnerSelected}
              className="ml-auto transition-colors duration-150"
            >
              Continue to Editor
            </Button>
          </>
        )}

        {activeSection === "editor" && (
          <>
            {hasUnsavedChanges && (
              <span className="text-sm text-amber-600 dark:text-amber-400">
                Unsaved changes
              </span>
            )}
            <Button
              onClick={() => {
                unlockSection("images");
                setActiveSection("images");
              }}
              className="ml-auto transition-colors duration-150"
            >
              Continue to Images
            </Button>
          </>
        )}

        {activeSection === "images" && (
          <Button
            onClick={() => {
              unlockSection("factcheck");
              setActiveSection("factcheck");
            }}
            className="ml-auto transition-colors duration-150"
          >
            Continue to Fact Check
          </Button>
        )}

        {activeSection === "factcheck" && (
          <>
            {!allClaimsReviewed && claims.length > 0 && (
              <span className="text-sm text-muted-foreground">
                {pendingClaimsCount}{" "}
                {pendingClaimsCount === 1 ? "claim" : "claims"} pending review
              </span>
            )}
            <Button
              onClick={() => {
                unlockSection("publish");
                setActiveSection("publish");
              }}
              disabled={claims.length > 0 && !allClaimsReviewed}
              className="ml-auto transition-colors duration-150"
            >
              Continue to Publish
            </Button>
          </>
        )}

        {activeSection === "publish" && (
          <div className="flex items-center gap-3 ml-auto">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <span>
                    <Button
                      variant="outline"
                      onClick={() => handlePublish(false)}
                      disabled={publishStatus === "publishing" || !publishReady}
                      className="transition-colors duration-150"
                    >
                      Publish as Draft
                    </Button>
                  </span>
                </TooltipTrigger>
                {!publishReady && publishSummary.blockers.length > 0 && (
                  <TooltipContent>
                    <ul className="list-disc pl-3 space-y-0.5 text-xs">
                      {publishSummary.blockers.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>

            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <span>
                      <AlertDialogTrigger
                        render={
                          <Button
                            disabled={
                              publishStatus === "publishing" || !publishReady
                            }
                            className="transition-colors duration-150"
                          >
                            {publishStatus === "publishing" ? (
                              <span className="flex items-center gap-2">
                                <span className="size-3.5 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                                Publishing…
                              </span>
                            ) : (
                              "Publish Live"
                            )}
                          </Button>
                        }
                      />
                    </span>
                  </TooltipTrigger>
                  {!publishReady && publishSummary.blockers.length > 0 && (
                    <TooltipContent>
                      <ul className="list-disc pl-3 space-y-0.5 text-xs">
                        {publishSummary.blockers.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Publish live to Contentful?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This will publish the article immediately. It will be
                    visible on the live site. This action can be reverted from
                    the Contentful dashboard.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      setConfirmOpen(false);
                      handlePublish(true);
                    }}
                  >
                    Confirm Publish
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>
    </div>
  );
}
