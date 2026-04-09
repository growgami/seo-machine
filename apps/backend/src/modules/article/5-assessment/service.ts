import type { WritingPlanData } from "../3-writing-plan/model";
import type { ArticleWriterData } from "../4-article-writer/model";
import type {
  ArticleAssessmentData,
  AssessmentComparison,
  ModelAssessment,
  RubricItem,
  RubricScore,
} from "./model";
import { buildStepUpdate } from "@seo-machine/ws/features/article";
import { z } from "zod";

import { DEFAULT_MODEL_KEY, generateObject } from "../../../ai";
import { MODEL_KEYS, type ModelKey } from "../4-article-writer/model";
import { ArticleWS } from "../connections";
import { ArticleRepository } from "../db";
import { PromptRepository } from "../prompts";
import { createStepStatus, runStep } from "../utils";
import { getBrandConfig } from "../../../db/brand-config-reader";

import { getRubric } from "./rubric";

export const ArticleAssessmentService = { run, rerunModel };

const STEP = 5;

// Schema for single rubric item evaluation
const singleRubricSchema = z.object({
  score: z.number().min(0).max(10),
  reasoning: z
    .string()
    .max(200, "Reasoning must be 200 characters or less")
    .describe("Specific reasoning with examples (MAX 200 chars)"),
});

// Schema for summary generation (no scores, just qualitative assessment)
const summarySchema = z.object({
  strengths: z.array(z.string()).describe("3-4 key strengths of the article"),
  weaknesses: z
    .array(z.string())
    .describe("2-3 specific areas for improvement"),
  summary: z.string().describe("2-3 sentence overall quality summary"),
});

interface AssessmentRunOptions {
  abortSignal?: AbortSignal;
}

async function run(workflowId: string, options?: AssessmentRunOptions) {
  const { abortSignal } = options ?? {};

  await runStep(
    {
      workflowId,
      step: STEP,
      runningMessage: "Starting article assessment process...",
      completeMessage: "Article assessment complete.",
    },
    async (ctx) => {
      // Fetch required data
      ctx.updateMessage("Fetching article data and writing plan...");

      const metadata = await ArticleRepository.getMetadata(workflowId);
      const writingPlanData =
        await ArticleRepository.getStepData<WritingPlanData>(workflowId, 3);

      // Check if all articles exist
      const articleData =
        await ArticleRepository.getAllModelStepData<ArticleWriterData>(
          workflowId,
          4,
          MODEL_KEYS as unknown as string[],
        );

      const availableModels = MODEL_KEYS.filter(
        (key) => articleData[key] !== null,
      );

      if (availableModels.length === 0) {
        throw new Error(
          "No articles found to assess. Please run Article Writer step first.",
        );
      }

      // Get rubric driven by current brand config
      const brand = await getBrandConfig();
      const rubric = getRubric(brand);

      ctx.updateMessage(
        `Using predefined ${rubric.length}-item rubric. Starting parallel evaluations...`,
      );

      // PARALLEL EVALUATION - Key change from sequential
      const assessmentPromises = availableModels.map((modelKey) => {
        const article = articleData[modelKey]?.data.article;
        if (!article) {
          console.warn(
            `[ASSESSMENT] articleData exists for ${modelKey} but article field is missing, skipping`,
          );
          return null;
        }

        return evaluateArticle({
          workflowId,
          modelKey,
          article,
          rubric,
          writingPlanStructure: writingPlanData?.data?.structure ?? "",
          title: metadata.title,
          keywords: metadata.keywords,
          abortSignal,
        });
      });

      // Wait for all evaluations to complete using Promise.allSettled for resilience
      const assessmentResults = await Promise.allSettled(
        assessmentPromises.filter(
          (p) => p !== null,
        ) as Promise<ModelAssessment>[],
      );

      // Build assessments record
      const assessments: Record<ModelKey, ModelAssessment> = {} as Record<
        ModelKey,
        ModelAssessment
      >;

      assessmentResults.forEach((result) => {
        if (result.status === "fulfilled" && result.value) {
          assessments[result.value.modelKey] = result.value;
          ctx.updateMessage(
            `Completed ${result.value.modelKey} assessment (Score: ${result.value.totalScore}/${result.value.maxTotalScore})`,
          );
        } else if (result.status === "rejected") {
          console.error("Assessment failed:", result.reason);
        }
      });

      // Calculate winner and rankings
      if (Object.keys(assessments).length === 0) {
        throw new Error(
          "All model assessments failed — no results to compare.",
        );
      }
      ctx.updateMessage("Determining winner and generating comparison...");

      const comparison = calculateComparison(assessments, rubric);

      // Store results
      const assessmentData: ArticleAssessmentData = {
        data: {
          rubric,
          assessments,
          comparison,
          generatedAt: Date.now(),
        },
        usage: {
          durationMs: 0, // Will be updated by runStep
        },
      };

      await ArticleRepository.setStepData(workflowId, STEP, assessmentData);

      // Broadcast winner announcement with new format
      const winnerStatus = createStepStatus(workflowId, STEP, {
        status: "complete",
        message: `🏆 Winner: ${comparison.winner} (Score: ${comparison.winnerScore}/${comparison.winnerMaxScore}) - ${comparison.winnerSummary}`,
      });
      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(
          workflowId,
          String(STEP),
          "complete",
          winnerStatus.message,
        ),
      );
    },
  );
}

async function rerunModel(workflowId: string, modelKey: ModelKey) {
  await runStep(
    {
      workflowId,
      step: STEP,
      runningMessage: `Re-evaluating ${modelKey}...`,
      completeMessage: `${modelKey} re-assessment complete.`,
    },
    async (ctx) => {
      // 1. Fetch existing assessment data
      const existingData =
        await ArticleRepository.getStepData<ArticleAssessmentData>(
          workflowId,
          STEP,
        );
      if (!existingData?.data) {
        throw new Error(
          "No existing assessment data — run full assessment first",
        );
      }

      // 2. Get article for this model
      const articleData =
        await ArticleRepository.getModelStepData<ArticleWriterData>(
          workflowId,
          4,
          modelKey,
        );

      if (!articleData?.data.article) {
        throw new Error(`No article found for model: ${modelKey}`);
      }

      // 3. Get dependencies
      const metadata = await ArticleRepository.getMetadata(workflowId);
      const writingPlanData =
        await ArticleRepository.getStepData<WritingPlanData>(workflowId, 3);

      // 4. Broadcast model-specific status
      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(
          workflowId,
          `${STEP}.${modelKey}`,
          "running",
          `Evaluating ${modelKey}...`,
        ),
      );

      // 5. Evaluate single model (reuses existing evaluateArticle function)
      ctx.updateMessage(`Evaluating ${modelKey}...`);
      const newAssessment = await evaluateArticle({
        workflowId,
        modelKey,
        article: articleData.data.article,
        rubric: existingData.data.rubric,
        writingPlanStructure: writingPlanData?.data?.structure ?? "",
        title: metadata.title,
        keywords: metadata.keywords,
      });

      // 6. Update assessments
      const updatedAssessments = {
        ...existingData.data.assessments,
        [modelKey]: newAssessment,
      };

      // 7. Recalculate rankings (reuses existing calculateComparison)
      ctx.updateMessage("Recalculating rankings...");
      const comparison = calculateComparison(
        updatedAssessments,
        existingData.data.rubric,
      );

      // 8. Save
      await ArticleRepository.setStepData(workflowId, STEP, {
        data: {
          rubric: existingData.data.rubric,
          assessments: updatedAssessments,
          comparison,
          generatedAt: Date.now(),
        },
        usage: existingData.usage,
      });

      // 9. Broadcast completion with score
      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(
          workflowId,
          `${STEP}.${modelKey}`,
          "complete",
          `${modelKey} updated (${newAssessment.totalScore}/${newAssessment.maxTotalScore})`,
        ),
      );

      // 10. Broadcast winner update
      const winnerStatus = createStepStatus(workflowId, STEP, {
        status: "complete",
        message: `🏆 Winner: ${comparison.winner} (Score: ${comparison.winnerScore}/${comparison.winnerMaxScore})`,
      });
      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(
          workflowId,
          String(STEP),
          "complete",
          winnerStatus.message,
        ),
      );
    },
  );
}

const MAX_EVAL_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000;

/**
 * Evaluates a single rubric item for an article.
 * Makes one LLM call per rubric item with verbose logging.
 */
async function evaluateSingleRubricItem(params: {
  workflowId: string;
  modelKey: ModelKey;
  article: string;
  rubricItem: RubricItem;
  writingPlanStructure: string;
  title: string;
  keywords: string;
  abortSignal?: AbortSignal;
}): Promise<RubricScore> {
  const { rubricItem } = params;
  const startTime = Date.now();

  console.log(`[RUBRIC] Starting: ${rubricItem.criterion} (${rubricItem.id})`);

  // Get single rubric template
  const template = await PromptRepository.getOrDefault(
    params.workflowId,
    5,
    "single-rubric-assessment",
  );

  const mainPrompt = await PromptRepository.renderWithBrand(template, {
    title: params.title,
    keywords: params.keywords,
    modelKey: params.modelKey,
    writingPlanStructure: params.writingPlanStructure,
    rubricId: rubricItem.id,
    rubricCategory: rubricItem.category.toUpperCase(),
    rubricCriterion: rubricItem.criterion,
    rubricDescription: rubricItem.description,
    rubricMaxPoints: String(rubricItem.maxPoints),
  });

  const fullPrompt = `${mainPrompt}

<Article>
${params.article}
</Article>`;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_EVAL_RETRIES; attempt++) {
    if (params.abortSignal?.aborted) {
      throw new Error("Evaluation aborted");
    }

    try {
      const { object } = await generateObject({
        modelKey: DEFAULT_MODEL_KEY,
        schema: singleRubricSchema,
        prompt: fullPrompt,
        abortSignal: params.abortSignal,
      });

      // Enforce 200-char limit (trim if needed)
      const trimmedReasoning =
        object.reasoning.length > 200
          ? object.reasoning.substring(0, 197) + "..."
          : object.reasoning;

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(
        `[RUBRIC] Complete: ${rubricItem.criterion} - Score: ${object.score}/10 (${elapsed}s)`,
      );

      return {
        rubricItemId: rubricItem.id,
        score: object.score,
        maxScore: rubricItem.maxPoints,
        reasoning: trimmedReasoning,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (params.abortSignal?.aborted) {
        console.error(
          `[RUBRIC] Aborted: ${rubricItem.criterion} (${rubricItem.id})`,
        );
        break;
      }

      if (attempt < MAX_EVAL_RETRIES) {
        const delayMs = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
        console.warn(
          `[RUBRIC] Retry ${attempt}/${MAX_EVAL_RETRIES} for ${rubricItem.criterion}, waiting ${delayMs}ms... Error: ${lastError.message}`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } else {
        console.error(
          `[RUBRIC] Failed: ${rubricItem.criterion} after ${MAX_EVAL_RETRIES} attempts. Error: ${lastError.message}`,
        );
      }
    }
  }

  // Fallback on failure
  return {
    rubricItemId: rubricItem.id,
    score: 0,
    maxScore: rubricItem.maxPoints,
    reasoning: `Evaluation failed: ${lastError?.message ?? "Unknown error"}`,
  };
}

/**
 * Generates qualitative summary (strengths, weaknesses, summary) based on computed scores.
 */
async function generateAssessmentSummary(params: {
  workflowId: string;
  modelKey: ModelKey;
  article: string;
  rubric: RubricItem[];
  scores: RubricScore[];
  writingPlanStructure: string;
  title: string;
  keywords: string;
  abortSignal?: AbortSignal;
}): Promise<{ strengths: string[]; weaknesses: string[]; summary: string }> {
  const startTime = Date.now();
  console.log(`[ASSESSMENT] Generating summary for ${params.modelKey}...`);

  // Build a summary of scores to include in the prompt
  const scoresText = params.scores
    .map((score) => {
      const rubricItem = params.rubric.find((r) => r.id === score.rubricItemId);
      return `- ${rubricItem?.criterion ?? score.rubricItemId}: ${score.score}/${score.maxScore} - ${score.reasoning}`;
    })
    .join("\n");

  const summaryPrompt = `You are an editorial compliance auditor. Based on the rubric evaluation scores below, provide a qualitative summary.

## Context
**Title:** ${params.title}
**Model Being Evaluated:** ${params.modelKey}

## Evaluation Scores
${scoresText}

## Your Task
Based on these scores:
1. Identify 3-4 key strengths of the article
2. Identify 2-3 specific areas for improvement
3. Write a 2-3 sentence overall quality summary

<Article>
${params.article}
</Article>`;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_EVAL_RETRIES; attempt++) {
    if (params.abortSignal?.aborted) {
      throw new Error("Summary generation aborted");
    }

    try {
      const { object } = await generateObject({
        modelKey: DEFAULT_MODEL_KEY,
        schema: summarySchema,
        prompt: summaryPrompt,
        abortSignal: params.abortSignal,
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(
        `[ASSESSMENT] Summary complete for ${params.modelKey} (${elapsed}s)`,
      );

      return {
        strengths: object.strengths,
        weaknesses: object.weaknesses,
        summary: object.summary,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (params.abortSignal?.aborted) {
        break;
      }

      if (attempt < MAX_EVAL_RETRIES) {
        const delayMs = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
        console.warn(
          `[ASSESSMENT] Summary retry ${attempt}/${MAX_EVAL_RETRIES}, waiting ${delayMs}ms... Error: ${lastError.message}`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } else {
        console.error(
          `[ASSESSMENT] Summary failed after ${MAX_EVAL_RETRIES} attempts. Error: ${lastError.message}`,
        );
      }
    }
  }

  // Fallback on failure
  return {
    strengths: [],
    weaknesses: ["Summary generation failed after multiple attempts"],
    summary: `Summary generation failed: ${lastError?.message ?? "Unknown error"}`,
  };
}

/**
 * Evaluates an article by making 13 parallel LLM calls (one per rubric item) + 1 summary call.
 */
async function evaluateArticle(params: {
  workflowId: string;
  modelKey: ModelKey;
  article: string;
  rubric: RubricItem[];
  writingPlanStructure: string;
  title: string;
  keywords: string;
  abortSignal?: AbortSignal;
}): Promise<ModelAssessment> {
  const startTime = Date.now();
  console.log(
    `[ASSESSMENT] Starting evaluation for ${params.modelKey} - ${params.rubric.length} rubric items`,
  );

  // Run rubric item evaluations sequentially (to avoid rate limits)
  // Models still run in parallel, but rubrics within each model are sequential
  const rubricScores: RubricScore[] = [];
  for (const rubricItem of params.rubric) {
    const score = await evaluateSingleRubricItem({
      workflowId: params.workflowId,
      modelKey: params.modelKey,
      article: params.article,
      rubricItem,
      writingPlanStructure: params.writingPlanStructure,
      title: params.title,
      keywords: params.keywords,
      abortSignal: params.abortSignal,
    });
    rubricScores.push(score);
  }

  // Warn if >50% of rubric items returned fallback score — assessment may be unreliable
  const failedItems = rubricScores.filter(
    (s) => s.score === 0 && s.reasoning.startsWith("Evaluation failed:"),
  );
  if (failedItems.length > rubricScores.length / 2) {
    console.warn(
      `[ASSESSMENT] ${failedItems.length}/${rubricScores.length} rubric items failed for ${params.modelKey} — scores may be unreliable`,
    );
  }

  // Calculate total scores
  let totalScore = 0;
  let maxTotalScore = 0;

  for (const rubricItem of params.rubric) {
    const score = rubricScores.find((s) => s.rubricItemId === rubricItem.id);
    if (score) {
      const weightedScore = score.score * rubricItem.weight;
      const weightedMax = rubricItem.maxPoints * rubricItem.weight;
      totalScore += Number.isFinite(weightedScore) ? weightedScore : 0;
      maxTotalScore += Number.isFinite(weightedMax) ? weightedMax : 0;
    }
  }

  const rubricElapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(
    `[ASSESSMENT] Rubrics complete for ${params.modelKey} - Total: ${totalScore}/${maxTotalScore} (${rubricElapsed}s)`,
  );

  // Generate qualitative summary
  const summary = await generateAssessmentSummary({
    workflowId: params.workflowId,
    modelKey: params.modelKey,
    article: params.article,
    rubric: params.rubric,
    scores: rubricScores,
    writingPlanStructure: params.writingPlanStructure,
    title: params.title,
    keywords: params.keywords,
    abortSignal: params.abortSignal,
  });

  const totalElapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(
    `[ASSESSMENT] Finished ${params.modelKey} - ${totalScore}/${maxTotalScore} (${totalElapsed}s total)`,
  );

  return {
    modelKey: params.modelKey,
    scores: rubricScores,
    totalScore,
    maxTotalScore,
    strengths: summary.strengths,
    weaknesses: summary.weaknesses,
    summary: summary.summary,
  };
}

function calculateComparison(
  assessments: Record<ModelKey, ModelAssessment>,
  rubric: RubricItem[],
): AssessmentComparison {
  // Sort by totalScore (points-based)
  const sorted = Object.values(assessments).sort(
    (a, b) => b.totalScore - a.totalScore,
  );

  if (sorted.length === 0) {
    throw new Error("No assessments to compare");
  }

  const winner = sorted[0];
  const winnerGap =
    sorted.length > 1 ? winner.totalScore - sorted[1].totalScore : 0;

  // Create rankings with new format
  const rankings = sorted.map((assessment, index) => ({
    rank: index + 1,
    modelKey: assessment.modelKey,
    score: assessment.totalScore,
    maxScore: assessment.maxTotalScore,
    gap: index === 0 ? 0 : sorted[0].totalScore - assessment.totalScore,
  }));

  // Generate winner summary (update thresholds for points)
  const winnerSummary = generateWinnerSummary(winner, winnerGap);

  // Generate competitive analysis
  const competitiveAnalysis = generateCompetitiveAnalysis(sorted);

  return {
    winner: winner.modelKey,
    winnerScore: winner.totalScore,
    winnerMaxScore: winner.maxTotalScore,
    rankings,
    winnerSummary,
    competitiveAnalysis,
  };
}

function generateWinnerSummary(winner: ModelAssessment, gap: number): string {
  if (!winner.maxTotalScore) {
    return `${winner.modelKey} won the assessment.`;
  }
  // Update thresholds for points-based system (assuming ~370 max points)
  const percentGap = (gap / winner.maxTotalScore) * 100;

  if (percentGap > 10) {
    return `${winner.modelKey} dominated with exceptional performance across all criteria.`;
  } else if (percentGap > 5) {
    return `${winner.modelKey} secured a clear victory with superior content quality and structure.`;
  } else if (percentGap > 2) {
    return `${winner.modelKey} edged ahead with consistent strengths in key areas.`;
  } else {
    return `${winner.modelKey} won in a very close competition, showing marginal advantages.`;
  }
}

function generateCompetitiveAnalysis(sorted: ModelAssessment[]): string {
  if (sorted.length === 1) {
    return "Only one article was available for assessment.";
  }

  const topTwo = sorted.slice(0, 2);
  const spread = sorted[0].totalScore - sorted[sorted.length - 1].totalScore;
  const maxScore = sorted[0].maxTotalScore;
  const percentSpread = maxScore > 0 ? (spread / maxScore) * 100 : 0;

  let analysis = `Score range: ${spread} points (${percentSpread.toFixed(1)}% spread). `;

  if (percentSpread < 5) {
    analysis +=
      "All models performed exceptionally well with minimal differences. ";
  } else if (percentSpread < 10) {
    analysis += "Competitive field with clear quality tiers. ";
  } else {
    analysis += "Significant performance variation between models. ";
  }

  // Highlight top performers
  const topStrengths = topTwo[0].strengths?.slice(0, 2) ?? [];
  analysis += `${topTwo[0].modelKey} excelled in: ${topStrengths.length > 0 ? topStrengths.join(", ") : "overall quality"}. `;

  if (topTwo.length > 1) {
    const runnerStrengths = topTwo[1].strengths?.slice(0, 1) ?? [];
    analysis += `${topTwo[1].modelKey} showed strength in: ${runnerStrengths.length > 0 ? runnerStrengths.join(", ") : "overall quality"}.`;
  }

  return analysis;
}
