import type { ArticleGeneration, ArticleGenerationMetadata } from "@/db/schema";
import type {
  KeywordTarget,
  StepStatus,
} from "@/components/article-generation/types";
import { workflowSteps } from "@/components/article-generation/types";

const STORAGE_KEY = "seo_preview_article_workflows";

export interface PreviewPipelineStep {
  status: StepStatus;
  message: string;
  data?: unknown;
}

export interface PreviewPipelineState {
  workflowId: string;
  status: "idle" | "paused" | "running" | "complete" | "cancelled";
  currentStep: number;
  keywordResearch?: KeywordResearchResult;
  selectedTarget?: KeywordTarget;
  steps: Record<string, PreviewPipelineStep>;
  modelStatuses: Record<string, StepStatus>;
  modelData: Record<string, unknown | null>;
}

export interface KeywordCluster {
  name: string;
  primaryKeyword: string;
  keywords: string[];
  avgDifficulty: "easy" | "medium" | "hard";
  opportunity: number;
}

export interface ContentGap {
  topic: string;
  reason: string;
  existingCoverage: "none" | "partial" | "outdated";
  opportunity: "high" | "medium" | "low";
}

export interface KeywordResearchResult {
  topic: string;
  clusters: KeywordCluster[];
  targets: KeywordTarget[];
  contentGaps: ContentGap[];
}

function createEmptyStepMap(): Record<string, PreviewPipelineStep> {
  return Object.fromEntries(
    workflowSteps.map((step) => [
      step.id,
      {
        status: "locked" as StepStatus,
        message: `${step.name} has not started yet.`,
      },
    ]),
  );
}

function readWorkflows(): ArticleGeneration[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  try {
    const data = JSON.parse(raw) as ArticleGeneration[];
    return data.map((workflow) => ({
      ...workflow,
      createdAt: new Date(workflow.createdAt),
      updatedAt: new Date(workflow.updatedAt),
    }));
  } catch {
    return [];
  }
}

function writeWorkflows(workflows: ArticleGeneration[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workflows));
}

function withWorkflows(
  mutator: (workflows: ArticleGeneration[]) => ArticleGeneration[],
) {
  const workflows = readWorkflows();
  const next = mutator(workflows);
  writeWorkflows(next);
  return next;
}

function generateId() {
  return `preview-${crypto.randomUUID()}`;
}

export function getPreviewArticleSettings() {
  return {
    step4Models: ["GPT_5_2", "GEMINI_3_FLASH", "CLAUDE_SONNET"],
  };
}

export function listPreviewArticleWorkflows(
  userId: string,
): ArticleGeneration[] {
  return readWorkflows()
    .filter((workflow) => workflow.userId === userId && !workflow.archived)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function createPreviewArticleWorkflow(
  userId: string,
  payload: { title: string; metadata?: ArticleGenerationMetadata },
): ArticleGeneration {
  const workflow: ArticleGeneration = {
    id: generateId(),
    title: payload.title,
    metadata: payload.metadata ?? {
      keywords: "",
      wordcount: { min: 1500, max: 2000 },
    },
    data: null,
    status: "not-started",
    archived: false,
    userId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  withWorkflows((workflows) => [workflow, ...workflows]);
  return workflow;
}

export function getPreviewArticleWorkflow(
  id: string,
  userId: string,
): ArticleGeneration {
  const workflow = readWorkflows().find(
    (item) => item.id === id && item.userId === userId,
  );
  if (!workflow) {
    throw new Error("Article workflow not found");
  }
  return workflow;
}

export function updatePreviewArticleWorkflow(
  id: string,
  userId: string,
  patch: {
    title: string;
    metadata?: ArticleGenerationMetadata;
    status?: ArticleGeneration["status"];
    data?: unknown;
  },
): ArticleGeneration {
  let updated: ArticleGeneration | null = null;

  withWorkflows((workflows) =>
    workflows.map((workflow) => {
      if (workflow.id !== id || workflow.userId !== userId) return workflow;
      updated = {
        ...workflow,
        title: patch.title,
        metadata: patch.metadata ?? workflow.metadata,
        status: patch.status ?? workflow.status,
        data: patch.data ?? workflow.data,
        updatedAt: new Date(),
      };
      return updated;
    }),
  );

  if (!updated) {
    throw new Error("Article workflow not found");
  }

  return updated;
}

export function archivePreviewArticleWorkflow(id: string, userId: string) {
  withWorkflows((workflows) =>
    workflows.map((workflow) =>
      workflow.id === id && workflow.userId === userId
        ? { ...workflow, archived: true, updatedAt: new Date() }
        : workflow,
    ),
  );
}

function persistPipeline(
  workflowId: string,
  userId: string,
  pipeline: PreviewPipelineState,
  status?: ArticleGeneration["status"],
  metadata?: ArticleGenerationMetadata,
  title?: string,
) {
  return updatePreviewArticleWorkflow(workflowId, userId, {
    title: title ?? getPreviewArticleWorkflow(workflowId, userId).title,
    metadata,
    status,
    data: {
      previewPipeline: pipeline,
    },
  });
}

export function getPreviewPipelineState(
  workflowId: string,
  userId: string,
): PreviewPipelineState | null {
  const workflow = getPreviewArticleWorkflow(workflowId, userId);
  const data = workflow.data as {
    previewPipeline?: PreviewPipelineState;
  } | null;
  return data?.previewPipeline ?? null;
}

export function startPreviewPipeline(
  workflowId: string,
  userId: string,
  metadata: {
    title: string;
    topic?: string;
    keywords: string;
    description?: string;
    tags?: string;
    articleStructure?: string;
    publishTarget?: "contentful" | "google-docs" | "both" | "none";
  },
): PreviewPipelineState {
  const topic = metadata.topic || metadata.keywords || metadata.title;
  const keywordResearch = generateKeywordResearch(topic);
  const steps = createEmptyStepMap();
  steps["keyword-research"] = {
    status: "pending",
    message: "Keyword research complete. Select a target to continue.",
    data: {
      ...keywordResearch,
      selectedKeyword: undefined,
    },
  };

  const pipeline: PreviewPipelineState = {
    workflowId,
    status: "paused",
    currentStep: 0,
    keywordResearch,
    steps,
    modelStatuses: {},
    modelData: {},
  };

  persistPipeline(
    workflowId,
    userId,
    pipeline,
    "pending",
    {
      ...(getPreviewArticleWorkflow(workflowId, userId)
        .metadata as ArticleGenerationMetadata),
      topic: metadata.topic,
      keywords: metadata.keywords,
      description: metadata.description,
      tags: metadata.tags,
      articleStructure: metadata.articleStructure,
      publishTarget: metadata.publishTarget ?? "contentful",
      wordcount: (
        getPreviewArticleWorkflow(workflowId, userId)
          .metadata as ArticleGenerationMetadata
      )?.wordcount ?? { min: 1500, max: 2000 },
    },
    metadata.title,
  );

  return pipeline;
}

export function approvePreviewKeywordTarget(
  workflowId: string,
  userId: string,
  target: KeywordTarget,
  metadata: {
    title: string;
    topic?: string;
    keywords: string;
    description?: string;
    tags?: string;
    articleStructure?: string;
    selectedKeywordTarget?: ArticleGenerationMetadata["selectedKeywordTarget"];
  },
  selectedModelKeys: string[],
): PreviewPipelineState {
  const keywordResearch =
    getPreviewPipelineState(workflowId, userId)?.keywordResearch ??
    generateKeywordResearch(
      metadata.topic || metadata.keywords || metadata.title,
    );

  const article = buildArticleMarkdown(target, metadata);
  const models =
    selectedModelKeys.length > 0
      ? selectedModelKeys
      : ["GPT_5_2", "GEMINI_3_FLASH", "CLAUDE_SONNET"];
  const modelData = Object.fromEntries(
    models.map((modelKey, index) => [
      modelKey,
      {
        data: {
          article: article
            .replace("{{MODEL_NAME}}", modelKey)
            .replace("{{VARIANT}}", `${index + 1}`),
        },
      },
    ]),
  );

  const modelStatuses = Object.fromEntries(
    models.map((modelKey) => [modelKey, "complete" as StepStatus]),
  );

  const steps = createEmptyStepMap();
  steps["keyword-research"] = {
    status: "complete",
    message: "Keyword target approved.",
    data: {
      ...keywordResearch,
      selectedKeyword: target.keyword,
    },
  };
  steps.planner = {
    status: "complete",
    message: "Research focus generated.",
    data: {
      data: {
        prompt: `Research the keyword "${target.keyword}" for an article focused on ${target.cluster}. Highlight market context, benefits, risks, and implementation details.`,
      },
      reasoning: [
        {
          type: "plan",
          text: `Selected the ${target.intent} search intent and centered the brief on ${target.contentGaps[0] ?? target.cluster}.`,
        },
      ],
      usage: {
        inputTokens: 480,
        outputTokens: 210,
        totalTokens: 690,
        durationMs: 1200,
      },
    },
  };
  steps.researcher = {
    status: "complete",
    message: "Research report compiled.",
    data: {
      runId: `preview-${workflowId}`,
      content: {
        audience: "Stablecoin users, builders, and payments operators",
        serpOverview: `Top results focus on definitions of ${target.keyword} but underserve hands-on implementation guidance and real-world examples.`,
        differentiation: `Lead with brand-specific context, concrete examples, and a clearer explanation of why ${target.keyword} matters now.`,
      },
      basis: [
        {
          field: "serpOverview",
          citations: [
            {
              url: "https://example.com",
              title: "Example Co",
              excerpts: [
                "Example Co is the placeholder brand.",
              ],
            },
          ],
          reasoning: "Use first-party context as the baseline for positioning.",
          confidence: "high",
        },
      ],
      report: `# Research Summary\n\n- Keyword: ${target.keyword}\n- Primary gap: ${target.contentGaps.join(", ")}\n- Angle: ${target.suggestedTitle}`,
      finalStats: { pagesRead: 12, pagesConsidered: 28 },
      timeline: [
        { timestamp: Date.now() - 30000, event: "Collected SERP overview" },
        { timestamp: Date.now() - 15000, event: "Extracted content gaps" },
      ],
      createdAt: Date.now() - 45000,
      finishedAt: Date.now(),
      model: "preview-researcher",
    },
  };
  steps["writing-planner"] = {
    status: "complete",
    message: "Article structure created.",
    data: {
      data: {
        structure: `# ${metadata.title}\n\n## Why ${target.keyword} matters\n## How it works\n## Benefits for stablecoin payments\n## Risks and trade-offs\n## Practical next steps`,
      },
      usage: {
        inputTokens: 390,
        outputTokens: 180,
        totalTokens: 570,
        durationMs: 980,
      },
    },
  };
  steps["article-writer"] = {
    status: "complete",
    message: "Drafts generated across selected models.",
    data: null,
  };
  steps["article-assessment"] = {
    status: "complete",
    message: "Best draft selected.",
    data: {
      data: {
        rubric: [
          {
            id: "brief",
            category: "brief_fidelity",
            criterion: "Matches brief",
            description: "Answers the target keyword with the selected angle.",
            weight: 3,
            maxPoints: 5,
          },
          {
            id: "clarity",
            category: "audience_comprehension",
            criterion: "Clear explanations",
            description: "Uses concrete, accessible language.",
            weight: 2,
            maxPoints: 5,
          },
          {
            id: "seo",
            category: "seo_technical",
            criterion: "SEO ready",
            description: "Uses keyword naturally and structures headings well.",
            weight: 2,
            maxPoints: 5,
          },
        ],
        assessments: Object.fromEntries(
          models.map((modelKey, index) => [
            modelKey,
            {
              modelKey,
              scores: [
                {
                  rubricItemId: "brief",
                  score: 5 - (index % 2),
                  maxScore: 5,
                  reasoning: "Strong alignment with the brief.",
                },
                {
                  rubricItemId: "clarity",
                  score: 4,
                  maxScore: 5,
                  reasoning: "Clear, concrete language.",
                },
                {
                  rubricItemId: "seo",
                  score: 4,
                  maxScore: 5,
                  reasoning: "Good heading structure and keyword usage.",
                },
              ],
              totalScore: 26 - index,
              maxTotalScore: 35,
              strengths: ["Clear structure", "Useful examples"],
              weaknesses: ["Could tighten the intro"],
              summary: `${modelKey} produced a solid operator-ready draft.`,
            },
          ]),
        ),
        comparison: {
          winner: models[0],
          winnerScore: 26,
          winnerMaxScore: 35,
          rankings: models.map((modelKey, index) => ({
            rank: index + 1,
            modelKey,
            score: 26 - index,
            maxScore: 35,
            gap: index,
          })),
          winnerSummary: `${models[0]} wins on structure, clarity, and brief fidelity.`,
          competitiveAnalysis:
            "The winning draft balances clear education with practical implementation detail.",
        },
        generatedAt: Date.now(),
      },
    },
  };
  steps["fact-checker"] = {
    status: "pending",
    message: "Final review ready. Approve to publish the draft.",
    data: {
      data: {
        articleModelKey: models[0],
        articleTitle: metadata.title,
        articleContent: article,
        facts: [
          {
            fact: {
              id: "fact-1",
              statement: `${target.keyword} helps users understand how payments move through your platform.`,
              searchQuery: `${target.keyword} brand stablecoin payments`,
              context: "Intro section",
              location: "Paragraph 2",
            },
            status: "True",
            reasoning:
              "The claim is framed educationally and aligns with the article angle.",
            sources: [
              {
                title: "Example Co",
                url: "https://example.com",
                snippet:
                  "Example Co focuses on its core product.",
              },
            ],
            confidence: 0.93,
            verifiedAt: Date.now(),
          },
          {
            fact: {
              id: "fact-2",
              statement: `Operators evaluating ${target.keyword} need practical examples and trade-offs.`,
              searchQuery: `${target.keyword} examples tradeoffs`,
              context: "Benefits section",
              location: "Paragraph 6",
            },
            status: "Mostly True",
            reasoning:
              "This is a synthesis statement and should be framed as guidance rather than a hard fact.",
            sources: [
              {
                title: "Learn Center research",
                url: "https://example.com",
                snippet:
                  "Educational content works best when paired with real examples and caveats.",
              },
            ],
            confidence: 0.77,
            verifiedAt: Date.now(),
            recommendations: [
              {
                replacement: `When evaluating ${target.keyword}, use concrete payment examples and note the main trade-offs for your use case.`,
                sourceIndices: [0],
                confidence: 0.81,
                approach: "qualify",
              },
            ],
          },
        ],
        summary: {
          totalFacts: 2,
          trueCount: 1,
          mostlyTrueCount: 1,
          misleadingCount: 0,
          falseCount: 0,
          unverifiableCount: 0,
          overallAccuracyScore: 91,
        },
        generatedAt: Date.now(),
      },
    },
  };

  const pipeline: PreviewPipelineState = {
    workflowId,
    status: "paused",
    currentStep: 6,
    keywordResearch,
    selectedTarget: target,
    steps,
    modelStatuses,
    modelData,
  };

  persistPipeline(
    workflowId,
    userId,
    pipeline,
    "pending",
    {
      ...(getPreviewArticleWorkflow(workflowId, userId)
        .metadata as ArticleGenerationMetadata),
      topic: metadata.topic,
      keywords: metadata.keywords,
      description: metadata.description,
      tags: metadata.tags,
      articleStructure: metadata.articleStructure,
      selectedKeywordTarget: metadata.selectedKeywordTarget,
      wordcount: (
        getPreviewArticleWorkflow(workflowId, userId)
          .metadata as ArticleGenerationMetadata
      )?.wordcount ?? { min: 1500, max: 2000 },
    },
    metadata.title,
  );

  return pipeline;
}

export function approvePreviewFinalReview(
  workflowId: string,
  userId: string,
): PreviewPipelineState {
  const workflow = getPreviewArticleWorkflow(workflowId, userId);
  const metadata = workflow.metadata as ArticleGenerationMetadata;
  const existing = getPreviewPipelineState(workflowId, userId);
  if (!existing?.selectedTarget) {
    throw new Error("No approved keyword target found");
  }

  const article = ((
    existing.modelData[Object.keys(existing.modelData)[0]] as {
      data?: { article?: string };
    }
  )?.data?.article ?? `# ${workflow.title}`) as string;
  const publisherData = {
    contentfulEntryId: `preview-entry-${workflowId.slice(-8)}`,
    contentfulEditorUrl:
      "https://app.contentful.com/spaces/demo/environments/master/entries/preview",
    contentfulStatus: "draft" as const,
    slug: slugify(workflow.title),
    title: workflow.title,
    summary:
      metadata.description ??
      `Preview draft for ${existing.selectedTarget.keyword}.`,
    utmLink: `https://example.com/blog/${slugify(workflow.title)}?utm_source=preview&utm_medium=article`,
    readTime: Math.max(
      1,
      Math.ceil(article.split(/\s+/).filter(Boolean).length / 200),
    ),
    author: "Example Co",
    topics: (metadata.tags ?? "example, blog")
      .split(",")
      .map((topic) => topic.trim())
      .filter(Boolean),
    keyTakeaways: [
      `Understand the opportunity behind ${existing.selectedTarget.keyword}.`,
      "Use clear examples and implementation detail.",
      "Publish as a draft for editorial review.",
    ],
    heroAssetId: `hero-${workflowId.slice(-6)}`,
    inlineAssetIds: [1, 2].map(
      (index) => `inline-${workflowId.slice(-6)}-${index}`,
    ),
    assetManifest: {
      hero: {
        altText: `${workflow.title} hero illustration`,
        aspectRatio: "16:9",
        stylePreset: "default",
      },
      inline: [
        {
          placementHeading: `Why ${existing.selectedTarget.keyword} matters`,
          altText: `${existing.selectedTarget.keyword} overview illustration`,
        },
      ],
    },
    googleDocsUrl: `https://docs.google.com/document/d/preview-${workflowId}`,
    publishedAt: new Date().toISOString(),
  };

  const steps = {
    ...existing.steps,
    "fact-checker": {
      ...existing.steps["fact-checker"],
      status: "complete" as StepStatus,
      message: "Final review approved.",
    },
    publisher: {
      status: "complete" as StepStatus,
      message: "Preview Contentful draft created.",
      data: {
        data: publisherData,
      },
    },
  };

  const pipeline: PreviewPipelineState = {
    ...existing,
    status: "complete",
    currentStep: 7,
    steps,
  };

  persistPipeline(
    workflowId,
    userId,
    pipeline,
    "complete",
    metadata,
    workflow.title,
  );
  return pipeline;
}

export function cancelPreviewPipeline(workflowId: string, userId: string) {
  const existing = getPreviewPipelineState(workflowId, userId);
  if (!existing) return;
  const pipeline: PreviewPipelineState = {
    ...existing,
    status: "cancelled",
    steps: Object.fromEntries(
      Object.entries(existing.steps).map(([key, value]) => [
        key,
        value.status === "running"
          ? {
              ...value,
              status: "cancelled" as StepStatus,
              message: "Cancelled.",
            }
          : value,
      ]),
    ),
  };
  persistPipeline(workflowId, userId, pipeline, "error");
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function generateKeywordResearch(topic: string): KeywordResearchResult {
  const normalized = topic.trim() || "stablecoin payments";
  const base = normalized.toLowerCase();
  return {
    topic: normalized,
    clusters: [
      {
        name: `${normalized} basics`,
        primaryKeyword: base,
        keywords: [base, `${base} explained`, `${base} guide`],
        avgDifficulty: "medium",
        opportunity: 88,
      },
      {
        name: `${normalized} use cases`,
        primaryKeyword: `${base} use cases`,
        keywords: [`${base} use cases`, `${base} examples`, `${base} benefits`],
        avgDifficulty: "easy",
        opportunity: 81,
      },
    ],
    targets: [
      {
        keyword: base,
        slug: slugify(base),
        suggestedTitle: `${normalized}: what it is, why it matters, and how to use it`,
        searchVolume: "medium",
        difficulty: "medium",
        intent: "informational",
        cluster: `${normalized} basics`,
        relatedKeywords: [
          `${base} explained`,
          `${base} guide`,
          `example ${base}`,
        ],
        contentGaps: [
          "implementation guidance",
          "real-world examples",
          "operator trade-offs",
        ],
        opportunity: 88,
      },
      {
        keyword: `${base} use cases`,
        slug: slugify(`${base} use cases`),
        suggestedTitle: `${normalized} use cases for stablecoin payments teams`,
        searchVolume: "low",
        difficulty: "easy",
        intent: "informational",
        cluster: `${normalized} use cases`,
        relatedKeywords: [`${base} examples`, `${base} benefits`],
        contentGaps: ["payments-focused examples", "decision framework"],
        opportunity: 81,
      },
      {
        keyword: `how ${base} works`,
        slug: slugify(`how ${base} works`),
        suggestedTitle: `How ${normalized} works in practice`,
        searchVolume: "low",
        difficulty: "easy",
        intent: "informational",
        cluster: `${normalized} basics`,
        relatedKeywords: [`${base} process`, `${base} architecture`],
        contentGaps: ["simple walkthrough", "visual explanation"],
        opportunity: 76,
      },
    ],
    contentGaps: [
      {
        topic: "Operator implementation detail",
        reason: `Most articles on ${normalized} stop at definitions and miss execution guidance.`,
        existingCoverage: "partial",
        opportunity: "high",
      },
      {
        topic: "Stablecoin-specific examples",
        reason:
          "Competitors rarely connect the topic to stablecoin payment workflows.",
        existingCoverage: "none",
        opportunity: "high",
      },
    ],
  };
}

function buildArticleMarkdown(
  target: KeywordTarget,
  metadata: { title: string; description?: string; topic?: string },
) {
  const description =
    metadata.description ??
    `This guide explains ${target.keyword} in practical terms for teams building or operating stablecoin payment experiences.`;

  return `# ${metadata.title}

${description}

## Why ${target.keyword} matters

${target.keyword} matters because it connects abstract industry language to concrete operator decisions. For your readers, the goal is not just definition-level clarity but knowing what to do next.

## How it works

In practice, ${target.keyword} should be explained with plain-language steps, clear system boundaries, and examples tied to stablecoin payments. Start with the core mechanic, then show where users, operators, and infrastructure meet.

## Benefits for stablecoin teams

The main benefit is sharper decision-making. A good article on ${target.keyword} reduces ambiguity, clarifies trade-offs, and gives the reader a better framework for evaluating payments flows, settlement paths, and user experience choices.

## Risks and trade-offs

Every implementation choice creates trade-offs. Teams should understand complexity, operational overhead, edge cases, and the difference between a concept sounding good in theory and working well in production.

## Practical next steps

Use this article as an internal brief: align on the definition, map it to your current workflow, and identify one or two examples you can test next.

## Key takeaways

- ${target.keyword} should be explained in practical, operator-friendly language.
- Stablecoin payment examples make the topic more useful and memorable.
- Editorial review should check both accuracy and implementation clarity.
`;
}
