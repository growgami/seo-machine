"use client";

import { useEffect, useState } from "react";
import { useStudioStore } from "@/stores/studio-store";
import { useWorkflowStore } from "@/stores/workflow-store";
import { useWorkflowConnection } from "@/components/article-generation/hooks/useWorkflowConnection";
import { fetchStudioSnapshot } from "@/components/article-generation/actions/workflow-actions";
import { getUnlockedSections, getRecommendedActiveSection } from "./selectors";
import { StudioProgressBar } from "./StudioProgressBar";
import { StudioBottomBar } from "./StudioBottomBar";
import { ActivityFeed } from "./ActivityFeed";
import { ConfigSection } from "./sections/ConfigSection";
import { KeywordSection } from "./sections/KeywordSection";
import { ComparisonSection } from "./sections/ComparisonSection";
import { EditorSection } from "./sections/EditorSection";
import { ImageSection } from "./sections/ImageSection";
import { FactCheckSection } from "./sections/FactCheckSection";
import { PublishSection } from "./sections/PublishSection";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import Link from "next/link";
import type { StudioSection, FactCheckClaim } from "@/types/studio";
import { apiFetch } from "@/lib/api-fetch";

const SECTIONS: Record<
  StudioSection,
  React.ComponentType<{ workflowId: string }>
> = {
  config: ConfigSection,
  keywords: KeywordSection,
  comparison: ComparisonSection,
  editor: EditorSection,
  images: ImageSection,
  factcheck: FactCheckSection,
  publish: PublishSection,
};

// Sections needing full width — hide activity rail
const WIDE_SECTIONS: StudioSection[] = ["comparison"];
// Sections needing focus — hide activity rail
const FOCUSED_SECTIONS: StudioSection[] = ["editor"];

interface StudioLayoutProps {
  workflowId: string;
}

export function StudioLayout({ workflowId }: StudioLayoutProps) {
  const {
    activeSection,
    articleTitle,
    editedContent,
    images,
    claims,
    seoMetadata,
    setActiveSection,
    unlockSections,
    setOriginalContent,
    setArticleTitle,
    setImages,
    setClaims,
    setSeoMetadata,
    applySnapshot,
  } = useStudioStore();
  const { stepStatuses } = useWorkflowStore();
  const factCheckerStatus = stepStatuses["fact-checker"];
  const assessmentStatus = stepStatuses["article-assessment"];
  const [isHydrating, setIsHydrating] = useState(true);
  const [activityOpen, setActivityOpen] = useState(true);

  const { loadPipelineState } = useWorkflowConnection({ workflowId });

  // Load pipeline state + studio snapshot in parallel on mount
  useEffect(() => {
    const hydrate = async () => {
      const [, snapshot] = await Promise.all([
        loadPipelineState(),
        fetchStudioSnapshot(workflowId).catch(() => null),
      ]);

      if (snapshot) {
        applySnapshot(snapshot, "initial");
        const toUnlock: StudioSection[] = [];
        if (snapshot.content?.draft) toUnlock.push("editor", "images");
        if (snapshot.seo?.title) toUnlock.push("publish");
        if (snapshot.claims?.length) toUnlock.push("factcheck");
        if (toUnlock.length > 0) unlockSections(toUnlock);
      }

      setIsHydrating(false);
    };

    hydrate();
  }, [workflowId, loadPipelineState, applySnapshot, unlockSections]);

  // Unlock studio sections based on workflow step statuses
  useEffect(() => {
    const state = useStudioStore.getState();
    const unlocked = getUnlockedSections({
      content: state.editedContent,
      images: state.images,
      claims: state.claims,
      seoMetadata: state.seoMetadata,
      stepStatuses,
    });
    unlockSections(unlocked);

    const currentSection = state.activeSection;
    const recommended = getRecommendedActiveSection(currentSection, unlocked);
    if (recommended !== currentSection) {
      setActiveSection(recommended);
    }
  }, [stepStatuses, unlockSections, setActiveSection]);

  // Auto-hydrate article content when fact-checker or assessment completes
  useEffect(() => {
    const fcStatus = stepStatuses["fact-checker"];
    const assessStatus = stepStatuses["article-assessment"];
    const hasContent = useStudioStore.getState().originalContent !== null;

    if (hasContent) return;
    if (fcStatus !== "complete" && assessStatus !== "complete") return;

    const hydrateContent = async () => {
      try {
        const fcRes = await apiFetch(`/article/data/${workflowId}/step/6`);
        if (fcRes.ok) {
          const fcData = await fcRes.json();
          const content = fcData?.data?.articleContent;
          if (content) {
            setOriginalContent(content);
            unlockSections(["editor", "images"]);

            const title = fcData?.data?.articleTitle ?? "";
            if (title) setArticleTitle(title);

            if (title) {
              const slug = title
                .normalize("NFKD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/[^a-z0-9\s-]/g, "")
                .trim()
                .replace(/\s+/g, "-")
                .replace(/-+/g, "-");

              const firstParagraph =
                content
                  .split("\n")
                  .filter(
                    (l: string) =>
                      l.trim() && !l.startsWith("#") && !l.startsWith("*"),
                  )[0] ?? "";
              const metaDesc = firstParagraph
                .replace(/\*\*/g, "")
                .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
                .slice(0, 160);

              const takeaways: string[] = [];
              const boldMatches = content.match(/\*\*([^*]{15,200})\*\*/g);
              if (boldMatches) {
                for (const match of boldMatches.slice(0, 5)) {
                  takeaways.push(match.replace(/\*\*/g, "").trim());
                }
              }

              const existingSeo = useStudioStore.getState().seoMetadata;
              if (!existingSeo.title) {
                setSeoMetadata({
                  title,
                  slug,
                  metaDescription: metaDesc,
                  keyTakeaways: takeaways,
                });
                unlockSections(["publish"]);
              }
            }

            try {
              const pubRes = await apiFetch(
                `/article/data/${workflowId}/step/7`,
              );
              if (pubRes.ok) {
                const pubData = await pubRes.json();
                const manifest = pubData?.data?.assetManifest;
                if (manifest) {
                  const hydratedImages: Array<{
                    index: number;
                    type: "hero" | "inline" | "chart";
                    url: string;
                    alt: string;
                    prompt: string;
                    afterHeading: string;
                    style: string;
                    status: "ready" | "generating" | "error";
                  }> = [];

                  if (manifest.hero?.cloudinaryUrl) {
                    hydratedImages.push({
                      index: 0,
                      type: "hero",
                      url: manifest.hero.cloudinaryUrl,
                      alt:
                        manifest.hero.altText ??
                        manifest.hero.title ??
                        "Hero image",
                      prompt: manifest.hero.prompt ?? "",
                      afterHeading: "",
                      style: manifest.hero.style ?? "isometric",
                      status: "ready" as const,
                    });
                  }

                  if (Array.isArray(manifest.inline)) {
                    manifest.inline.forEach(
                      (asset: Record<string, unknown>, i: number) => {
                        if (asset.cloudinaryUrl) {
                          hydratedImages.push({
                            index: i + 1,
                            type:
                              (asset.type as string) === "chart"
                                ? "chart"
                                : "inline",
                            url: asset.cloudinaryUrl as string,
                            alt:
                              (asset.altText as string) ??
                              (asset.title as string) ??
                              "",
                            prompt: (asset.prompt as string) ?? "",
                            afterHeading:
                              (asset.placementHeading as string) ?? "",
                            style: (asset.style as string) ?? "isometric",
                            status: "ready" as const,
                          });
                        }
                      },
                    );
                  }

                  if (hydratedImages.length > 0) {
                    setImages(hydratedImages);
                  }
                }
              }
            } catch {
              // non-blocking
            }

            const facts = fcData?.data?.facts;
            if (Array.isArray(facts) && facts.length > 0) {
              const claimsData: FactCheckClaim[] = facts.map(
                (f: Record<string, unknown>, i: number) => ({
                  id: `claim-${i}`,
                  claim: (f.claim as string) ?? (f.text as string) ?? "",
                  verdict: (f.verdict as string) ?? "unverified",
                  source: (f.source as string) ?? "",
                  confidence: (f.confidence as number) ?? 0.5,
                  resolution: "pending" as const,
                }),
              );
              setClaims(claimsData);
              unlockSections(["factcheck"]);
            }
            return;
          }
        }

        const assessRes = await apiFetch(`/article/data/${workflowId}/step/5`);
        if (assessRes.ok) {
          const assessData = await assessRes.json();
          const winnerKey = assessData?.data?.comparison?.winner;
          if (winnerKey) {
            const modelRes = await apiFetch(
              `/article/data/${workflowId}/step/4/model/${winnerKey}`,
            );
            if (modelRes.ok) {
              const modelData = await modelRes.json();
              const article =
                modelData?.data?.articleContent ?? modelData?.data?.article;
              if (article) {
                setOriginalContent(article);
                unlockSections(["editor", "images"]);
              }
            }
          }
        }
      } catch {
        toast.error("Failed to load article content from pipeline");
      }
    };

    hydrateContent();
  }, [
    factCheckerStatus,
    assessmentStatus,
    workflowId,
    setOriginalContent,
    unlockSections,
    setArticleTitle,
    setSeoMetadata,
    setImages,
    setClaims,
  ]);

  const ActiveSection = SECTIONS[activeSection];

  const hasRunningStep = Object.values(stepStatuses).some(
    (s) => s === "running",
  );

  const showActivity =
    activityOpen &&
    !WIDE_SECTIONS.includes(activeSection) &&
    !FOCUSED_SECTIONS.includes(activeSection);

  return (
    <div className="studio-shell">
      {/* Topbar */}
      <header className="studio-topbar">
        <Link href="/article-generation" className="studio-back-link">
          ← Articles
        </Link>
        {articleTitle && (
          <>
            <span className="studio-title-sep">/</span>
            <span className="studio-article-title">{articleTitle}</span>
          </>
        )}
        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          {hasRunningStep && (
            <div className="studio-status-pill" data-status="running">
              <span className="studio-status-dot" />
              Running
            </div>
          )}
          <button
            type="button"
            onClick={() => setActivityOpen((v) => !v)}
            className="studio-activity-toggle"
          >
            {activityOpen ? "Hide log" : "Show log"}
          </button>
        </div>
      </header>

      {/* Three-panel grid */}
      <div
        className={`studio-content-grid${showActivity ? " with-activity" : ""}`}
      >
        {/* Left: pipeline rail */}
        <aside className="pipeline-rail">
          <StudioProgressBar />
        </aside>

        {/* Center: main content */}
        <main className="studio-main">
          {isHydrating ? (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-72" />
              <div
                style={{
                  marginTop: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            </div>
          ) : (
            <ActiveSection workflowId={workflowId} />
          )}
        </main>

        {/* Right: activity rail */}
        {showActivity && (
          <aside className="activity-rail">
            <ActivityFeed />
          </aside>
        )}
      </div>

      <StudioBottomBar workflowId={workflowId} />
    </div>
  );
}
