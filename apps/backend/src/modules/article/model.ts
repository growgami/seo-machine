import { t } from "elysia";

export type WorkflowSocket = {
  send(data: ArticleWorkflowStep): void;
};

const status = t.Union([
  t.Literal("not-started"),
  t.Literal("pending"),
  t.Literal("running"),
  t.Literal("complete"),
  t.Literal("error"),
  t.Literal("cancelled"),
]);
export type Status = typeof status.static;

export const articleWorkflowMessage = t.Object({
  workflowId: t.String(),
  command: t.Union([
    t.Literal("connect"),
    t.Literal("start"),
    t.Literal("stop"),
    t.Literal("re-run"),
  ]),
  params: t.Optional(
    t.Object({
      step: t.Optional(t.Number()),
      modelKey: t.Optional(t.String()),
      cascade: t.Optional(t.Boolean()),
      metadata: t.Optional(
        t.Object({
          title: t.String(),
          keywords: t.String(),
          topic: t.Optional(t.String()),
          description: t.Optional(t.String()),
          tags: t.Optional(t.String()),
          wordCount: t.Optional(
            t.Object({
              min: t.Number(),
              max: t.Number(),
            }),
          ),
          articleStructure: t.Optional(t.String()),
          publishTarget: t.Optional(
            t.Union([
              t.Literal("contentful"),
              t.Literal("google-docs"),
              t.Literal("both"),
              t.Literal("none"),
            ]),
          ),
          keywordTargetId: t.Optional(t.String()),
          selectedKeywordTarget: t.Optional(
            t.Object({
              keyword: t.String(),
              clusterId: t.Optional(t.String()),
              opportunity: t.Optional(t.Number()),
              rationale: t.Optional(t.String()),
              suggestedTitle: t.Optional(t.String()),
            }),
          ),
          stylePreset: t.Optional(t.Literal("default")),
          userId: t.Optional(t.String()),
        }),
      ),
    }),
  ),
});

export type ArticleWorkflowMessage = typeof articleWorkflowMessage.static;

export const articleWorkflowStep = t.Object({
  workflowId: t.String(),
  step: t.Number(),
  status: status,
  stepName: t.String(),
  message: t.String(),
  data: t.Optional(t.Unknown()),
  modelKey: t.Optional(t.String()),
});
export type ArticleWorkflowStep = typeof articleWorkflowStep.static;

export const articleWorkflowStatus = t.Object({
  workflowId: t.String(),
  currentStep: t.Number(),
  status: status,
  steps: t.Array(articleWorkflowStep),
});
export type ArticleWorkflowStatus = typeof articleWorkflowStatus.static;

export const WORKFLOW_STEPS = [
  {
    step: 0,
    name: "Keyword Research",
    description: "Analyzing keywords and competition.",
  },
  {
    step: 1,
    name: "Planner",
    description: "Generating research focus for article.",
  },
  {
    step: 2,
    name: "Researcher",
    description: "Researching and generating report.",
  },
  {
    step: 3,
    name: "Writing Planner",
    description: "Writing outline for article.",
  },
  {
    step: 4,
    name: "Article Writer",
    description: "Writing article sections.",
  },
  {
    step: 5,
    name: "Article Assessment",
    description: "Evaluating articles with weighted rubric scoring system.",
  },
  {
    step: 6,
    name: "Fact Checker",
    description: "Verifying factual accuracy with web research.",
  },
  {
    step: 7,
    name: "Publisher",
    description: "Creating draft in Contentful and/or Google Docs.",
  },
] as const;
