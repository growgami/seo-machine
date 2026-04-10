"use client";

import { useState, useEffect, useRef } from "react";
import { useStudioStore } from "@/stores/studio-store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Check, X, AlertTriangle } from "lucide-react";
import type { FactCheckClaim } from "@/types/studio";
import { apiFetch } from "@/lib/api-fetch";

const VERDICT_COLORS: Record<string, string> = {
  true: "text-emerald-600 dark:text-emerald-400",
  false: "text-red-600 dark:text-red-400",
  misleading: "text-amber-600 dark:text-amber-400",
  unverified: "text-muted-foreground",
  disputed: "text-amber-600 dark:text-amber-400",
};

const RESOLUTION_STYLE: Record<string, string> = {
  accepted:
    "border-l-2 border-l-emerald-600 dark:border-l-emerald-500 pl-4 bg-emerald-50/50 dark:bg-emerald-950/30",
  edited: "border-l-2 border-l-foreground pl-4 bg-muted/30",
  removed: "border-l-2 border-l-red-300 dark:border-l-red-700 pl-4 opacity-50",
  pending: "pl-4",
};

interface FactCheckSectionProps {
  workflowId: string;
}

export function FactCheckSection({ workflowId }: FactCheckSectionProps) {
  const { claims, resolveClaim, markFieldDirty } = useStudioStore();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist claim resolutions to backend when they change (debounced)
  useEffect(() => {
    if (claims.length === 0) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const saveClaims = async () => {
        try {
          const payload = {
            claims: claims.map((c) => ({
              id: c.id,
              resolution: c.resolution,
              ...(c.editedText !== undefined
                ? { editedText: c.editedText }
                : {}),
            })),
          };
          await apiFetch(`/article/studio/${workflowId}/claims`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        } catch {
          // non-blocking
        }
      };
      saveClaims();
    }, 500);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [claims, workflowId]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const pendingCount = claims.filter((c) => c.resolution === "pending").length;

  if (claims.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-2">
        <p className="text-[13px] text-muted-foreground">
          No fact-check claims available.
        </p>
      </div>
    );
  }

  const handleAccept = (id: string) => {
    resolveClaim(id, "accepted");
    markFieldDirty("claims");
  };
  const handleRemove = (id: string) => {
    resolveClaim(id, "removed");
    markFieldDirty("claims");
  };

  const handleEdit = (claim: FactCheckClaim) => {
    setEditingId(claim.id);
    setEditText(claim.editedText ?? claim.claim);
  };

  const handleSaveEdit = (id: string) => {
    resolveClaim(id, "edited", editText);
    markFieldDirty("claims");
    setEditingId(null);
    setEditText("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-heading">Fact Check</h2>
        <p className="text-caption mt-1">
          Review each claim before publishing.
          {pendingCount > 0 && (
            <span
              className="text-[13px] ml-2"
              style={{ color: "var(--studio-text-3)" }}
            >
              {pendingCount} pending
            </span>
          )}
        </p>
        {pendingCount > 0 && (
          <Button
            variant="link"
            size="sm"
            onClick={() =>
              claims.forEach((c) => {
                if (c.resolution === "pending") resolveClaim(c.id, "accepted");
              })
            }
            className="text-[13px] font-medium text-foreground hover:text-foreground/80 px-0 mt-1 h-auto"
          >
            Accept all
          </Button>
        )}
      </div>

      <div className="flex flex-col">
        {claims.map((claim, i) => {
          const isEditing = editingId === claim.id;
          const verdictColor =
            VERDICT_COLORS[claim.verdict.toLowerCase()] ??
            VERDICT_COLORS.unverified;
          const resolutionStyle = RESOLUTION_STYLE[claim.resolution] ?? "";
          const confidencePct = Math.round(claim.confidence * 100);

          return (
            <div
              key={claim.id}
              className={cn(
                "py-4 transition-all duration-150",
                resolutionStyle,
              )}
              style={
                i < claims.length - 1
                  ? { borderBottom: "1px solid var(--studio-border)" }
                  : undefined
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <textarea
                      className="w-full text-[13px] rounded-lg px-3 py-2 resize-none focus:outline-none"
                      style={{
                        border: "1px solid var(--studio-border)",
                        background: "var(--surface-2)",
                        color: "var(--studio-text-1)",
                      }}
                      rows={3}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                    />
                  ) : (
                    <p
                      className={cn(
                        "text-[14px] leading-relaxed",
                        claim.resolution === "removed" && "line-through",
                      )}
                      style={{
                        color:
                          claim.resolution === "removed"
                            ? "var(--studio-text-3)"
                            : "var(--studio-text-1)",
                      }}
                    >
                      {claim.editedText ?? claim.claim}
                    </p>
                  )}

                  {!isEditing && (
                    <p
                      className="mt-1.5 text-[12px]"
                      style={{ color: "var(--studio-text-2)" }}
                    >
                      {confidencePct}% confidence
                      {claim.source && (
                        <span
                          className="studio-mono ml-2 truncate max-w-sm inline-block align-bottom"
                          style={{ color: "var(--studio-text-3)" }}
                        >
                          {claim.source}
                        </span>
                      )}
                    </p>
                  )}
                </div>

                <span
                  className={cn(
                    "text-[12px] font-medium shrink-0 flex items-center gap-0.5",
                    verdictColor,
                  )}
                >
                  {["true", "verified"].includes(
                    claim.verdict.toLowerCase(),
                  ) && <Check size={12} />}
                  {claim.verdict.toLowerCase() === "false" && <X size={12} />}
                  {["misleading", "unverifiable"].includes(
                    claim.verdict.toLowerCase(),
                  ) && <AlertTriangle size={12} />}
                  {claim.verdict}
                </span>
              </div>

              <div className="mt-2.5 flex items-center gap-0">
                {isEditing ? (
                  <>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleSaveEdit(claim.id)}
                      className="min-h-8 text-[12px] font-medium px-0"
                      style={{ color: "var(--studio-text-2)" }}
                    >
                      Save
                    </Button>
                    <span className="mx-2 text-border text-[12px] select-none">
                      ·
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setEditingId(null)}
                      className="min-h-8 text-[12px] font-medium text-muted-foreground hover:text-foreground px-0"
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleAccept(claim.id)}
                      disabled={claim.resolution === "accepted"}
                      className={cn(
                        "min-h-8 text-[12px] font-medium px-0 disabled:opacity-30",
                        claim.resolution === "accepted"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400",
                      )}
                    >
                      {claim.resolution === "accepted" ? "Accepted" : "Accept"}
                    </Button>
                    <span className="mx-2 text-border text-[12px] select-none">
                      ·
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleEdit(claim)}
                      disabled={claim.resolution === "removed"}
                      className="min-h-8 text-[12px] font-medium text-muted-foreground hover:text-foreground px-0 disabled:opacity-30"
                    >
                      Edit
                    </Button>
                    <span className="mx-2 text-border text-[12px] select-none">
                      ·
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleRemove(claim.id)}
                      disabled={claim.resolution === "removed"}
                      className={cn(
                        "min-h-8 text-[12px] font-medium px-0 disabled:opacity-30",
                        claim.resolution === "removed"
                          ? "text-destructive/60"
                          : "text-muted-foreground hover:text-destructive",
                      )}
                    >
                      {claim.resolution === "removed" ? "Removed" : "Remove"}
                    </Button>

                    {claim.resolution !== "pending" &&
                      claim.resolution !== "accepted" &&
                      claim.resolution !== "removed" && (
                        <>
                          <span className="mx-2 text-border text-[12px] select-none">
                            ·
                          </span>
                          <span className="text-[12px] font-medium text-foreground">
                            {claim.resolution}
                          </span>
                        </>
                      )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
