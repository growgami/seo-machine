"use client";

import type { ArticleGeneration, ArticleGenerationMetadata } from "@/db/schema";
import { notFound } from "next/navigation";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Tabs } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth/hooks";
import {
  getPreviewArticleSettings,
  getPreviewArticleWorkflow,
  updatePreviewArticleWorkflow,
} from "@/lib/preview/article-generation";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import { useWorkflowStore } from "@/stores/workflow-store";

import {
  getArticleWorkflow,
  updateArticleWorkflow,
} from "../../app/(main)/article-generation/_actions";
import { getArticleSettings } from "../../app/(main)/article-generation/_actions/settings";
import { fetchStepData } from "./actions/workflow-actions";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import { PageHeader } from "./components/PageHeader";
import { MetadataTab } from "./components/tabs/MetadataTab";
import { WorkflowStepTab } from "./components/tabs/WorkflowStepTab";
import { WorkflowTabs } from "./components/WorkflowTabs";
import {
  useWorkflowConnection,
  type WorkflowMetadata,
} from "./hooks/useWorkflowConnection";
import { type KeywordTarget, workflowSteps } from "./types";

interface ArticleGenerationDetailPageProps {
  taskId: string;
}

export function ArticleGenerationDetailPage({
  taskId,
}: ArticleGenerationDetailPageProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [task, setTask] = useState<ArticleGeneration | null>(null);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isApprovingKeyword, setIsApprovingKeyword] = useState(false);
  const [activeTab, setActiveTab] = useState("metadata");

  const [topic, setTopic] = useState("");
  const [title, setTitle] = useState("");
  const [keywords, setKeywords] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [wordcountMin, setWordcountMin] = useState(1500);
  const [wordcountMax, setWordcountMax] = useState(2000);
  const [articleStructure, setArticleStructure] = useState("");

  const [selectedModelKeys, setSelectedModelKeys] = useState<string[]>([]);
  const loadedTaskKeyRef = useRef<string | null>(null);

  const stepStatuses = useWorkflowStore((s) => s.stepStatuses);
  const stepMessages = useWorkflowStore((s) => s.stepMessages);
  const stepData = useWorkflowStore((s) => s.stepData);
  const modelStatuses = useWorkflowStore((s) => s.modelStatuses);
  const modelData = useWorkflowStore((s) => s.modelData);
  const connectionState = useWorkflowStore((s) => s.connectionState);
  const isWorkflowRunning = useWorkflowStore((s) => s.isWorkflowRunning);
  const isWorkflowComplete = useWorkflowStore((s) => s.isWorkflowComplete);

  const {
    startWorkflow,
    approvePipelineStep,
    loadPipelineState,
    cancelWorkflow,
    rerunStep,
    reconnect,
  } = useWorkflowConnection({
    workflowId: taskId,
    selectedModelKeys,
    userId: user?.id,
  });

  const isStepAccessible = useCallback(
    (stepId: string) =>
      stepId === "keyword-research" || stepStatuses[stepId] !== "locked",
    [stepStatuses],
  );

  useEffect(() => {
    if (user && taskId) {
      const taskKey = `${user.id}:${taskId}`;
      if (loadedTaskKeyRef.current === taskKey) {
        return;
      }
      loadedTaskKeyRef.current = taskKey;
      void loadTask();
    }
    return () => {
      useWorkflowStore.getState().reset();
    };
  }, [user, taskId]);

  const loadTask = async () => {
    if (!user) return;

    try {
      setIsPageLoading(true);

      const [loadedTask, settings] = PREVIEW_MODE
        ? [
            getPreviewArticleWorkflow(taskId, user.id),
            getPreviewArticleSettings(),
          ]
        : await Promise.all([
            getArticleWorkflow(taskId, user.id),
            getArticleSettings(user.id),
          ]);

      setTask(loadedTask);
      setSelectedModelKeys(settings.step4Models);

      setTitle(loadedTask.title);
      const metadata = loadedTask.metadata as ArticleGenerationMetadata | null;
      if (metadata) {
        setTopic(metadata.topic ?? metadata.keywords ?? "");
        setKeywords(metadata.keywords ?? "");
        setDescription(metadata.description ?? "");
        setTags(metadata.tags ?? "");
        setWordcountMin(metadata.wordcount?.min ?? 1500);
        setWordcountMax(metadata.wordcount?.max ?? 2000);
        setArticleStructure(metadata.articleStructure ?? "");
      }

      await loadPipelineState();
    } catch (error) {
      console.error("Failed to load workflow:", error);
      toast.error("Failed to load workflow");
      router.push("/article-generation");
    } finally {
      setIsPageLoading(false);
    }
  };

  const buildMetadata = (): ArticleGenerationMetadata => ({
    topic: topic || undefined,
    keywords,
    description: description || undefined,
    tags: tags || undefined,
    wordcount: {
      min: wordcountMin,
      max: wordcountMax,
    },
    articleStructure: articleStructure || undefined,
    publishTarget: "contentful",
    stylePreset: "default",
  });

  const handleSave = async () => {
    if (!user || !task || isSaving) return;

    try {
      setIsSaving(true);

      const updatedTask = PREVIEW_MODE
        ? updatePreviewArticleWorkflow(task.id, user.id, {
            title,
            metadata: buildMetadata(),
          })
        : await updateArticleWorkflow(
            {
              id: task.id,
              title,
              metadata: buildMetadata(),
            },
            user.id,
          );

      setTask(updatedTask);
      toast.success("Metadata saved");
    } catch (error) {
      console.error("Failed to save workflow:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save workflow",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveKeywordTarget = async (target: KeywordTarget) => {
    if (!user || !task || isApprovingKeyword) return;

    const keyword = String(target.keyword ?? "");
    const suggestedTitle = String(target.suggestedTitle ?? title ?? keyword);
    const cluster = String(target.cluster ?? "");
    const relatedKeywords = Array.isArray(target.relatedKeywords)
      ? target.relatedKeywords.map(String)
      : [];
    const contentGaps = Array.isArray(target.contentGaps)
      ? target.contentGaps.map(String)
      : [];

    const metadata: ArticleGenerationMetadata = {
      ...buildMetadata(),
      topic: topic || keywords || keyword,
      keywords: [keyword, ...relatedKeywords].filter(Boolean).join(", "),
      description:
        description ||
        `Targeting ${keyword}. Address gaps in ${contentGaps.slice(0, 3).join(", ") || cluster}.`,
      tags: tags || [cluster, "learn"].filter(Boolean).join(", "),
      selectedKeywordTarget: {
        keyword,
        clusterId: cluster || undefined,
        opportunity:
          typeof target.opportunity === "number"
            ? target.opportunity
            : undefined,
        rationale: contentGaps.join(", ") || undefined,
        suggestedTitle,
      },
    };

    try {
      setIsApprovingKeyword(true);
      setTitle(suggestedTitle);
      setKeywords(metadata.keywords);
      setDescription(metadata.description ?? "");
      setTags(metadata.tags ?? "");
      setTopic(metadata.topic ?? "");

      const updatedTask = PREVIEW_MODE
        ? updatePreviewArticleWorkflow(task.id, user.id, {
            title: suggestedTitle,
            metadata,
          })
        : await updateArticleWorkflow(
            {
              id: task.id,
              title: suggestedTitle,
              metadata,
            },
            user.id,
          );

      setTask(updatedTask);

      const approvalMetadata: WorkflowMetadata = {
        title: suggestedTitle,
        topic: metadata.topic,
        keywords: metadata.keywords,
        description: metadata.description,
        tags: metadata.tags,
        wordCount: { min: wordcountMin, max: wordcountMax },
        articleStructure: metadata.articleStructure,
        publishTarget: "contentful",
        selectedKeywordTarget: metadata.selectedKeywordTarget,
        stylePreset: "default",
        userId: user.id,
      };

      await approvePipelineStep({
        step: 0,
        target,
        metadata: approvalMetadata,
      });
      toast.success("Keyword target approved");
    } catch (error) {
      console.error("Failed to approve keyword target:", error);
      toast.error("Failed to approve keyword target");
    } finally {
      setIsApprovingKeyword(false);
    }
  };

  if (isPageLoading) {
    return <LoadingSkeleton />;
  }

  if (!task) {
    notFound();
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-desktop py-6 px-4 sm:px-6 lg:px-8">
        <PageHeader
          title={task.title}
          workflowId={task.id}
          connectionState={connectionState}
          isWorkflowRunning={isWorkflowRunning}
          isWorkflowComplete={isWorkflowComplete}
          hasMetadata={Boolean(task.metadata)}
          userId={user?.id ?? ""}
          onBack={() => router.push("/article-generation")}
          onStartWorkflow={() =>
            startWorkflow({
              title,
              topic: topic || keywords || title,
              keywords,
              description: description || undefined,
              tags: tags || undefined,
              wordCount: { min: wordcountMin, max: wordcountMax },
              articleStructure: articleStructure || undefined,
              publishTarget: "contentful",
              stylePreset: "default",
              userId: user?.id,
            })
          }
          onCancelWorkflow={cancelWorkflow}
          onSettingsSave={setSelectedModelKeys}
          onRetry={reconnect}
        />

        <div className="flex flex-col lg:flex-row gap-6">
          <Tabs
            value={activeTab}
            onValueChange={async (value) => {
              if (value === "metadata" || isStepAccessible(value)) {
                setActiveTab(value);
                if (value !== "metadata") {
                  await fetchStepData(taskId, value);
                }
              }
            }}
            orientation="vertical"
            className="flex-1"
          >
            <WorkflowTabs
              stepStatuses={stepStatuses}
              isStepAccessible={isStepAccessible}
            />

            <MetadataTab
              topic={topic}
              title={title}
              keywords={keywords}
              description={description}
              tags={tags}
              wordcountMin={wordcountMin}
              wordcountMax={wordcountMax}
              articleStructure={articleStructure}
              isSaving={isSaving}
              onTopicChange={setTopic}
              onTitleChange={setTitle}
              onKeywordsChange={setKeywords}
              onDescriptionChange={setDescription}
              onTagsChange={setTags}
              onWordcountMinChange={setWordcountMin}
              onWordcountMaxChange={setWordcountMax}
              onArticleStructureChange={setArticleStructure}
              onSave={handleSave}
            />

            {workflowSteps.map((step) => (
              <WorkflowStepTab
                key={step.id}
                stepId={step.id}
                stepName={step.name}
                stepNumber={step.step}
                status={stepStatuses[step.id]}
                message={stepMessages[step.id]}
                isWorkflowRunning={isWorkflowRunning}
                onRerun={(stepNumber, cascade) =>
                  rerunStep(stepNumber, undefined, cascade)
                }
                onRerunModel={(stepNumber, modelKey) =>
                  rerunStep(stepNumber, modelKey)
                }
                onApproveKeywordTarget={
                  step.step === 0 ? handleApproveKeywordTarget : undefined
                }
                onApproveFinalReview={
                  step.step === 6
                    ? () => approvePipelineStep({ step: 6 })
                    : undefined
                }
                stepData={stepData[step.id]}
                articleTitle={task.title}
                hasArticleStructure={Boolean(articleStructure?.trim())}
                modelStatuses={step.step === 4 ? modelStatuses : undefined}
                modelData={step.step === 4 ? modelData : undefined}
                selectedModelKeys={
                  step.step === 4 ? selectedModelKeys : undefined
                }
              />
            ))}
          </Tabs>
        </div>
      </div>
    </div>
  );
}
