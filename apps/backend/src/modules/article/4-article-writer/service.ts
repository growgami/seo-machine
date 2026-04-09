import type { ResearcherData } from "../2-researcher/service";
import type { ArticleSnapshot } from "./audit";
import { countWords } from "@seo-machine/linter";
import { buildStepUpdate } from "@seo-machine/ws/features/article";
import { generateText } from "ai";

import { getProvider, MODELS } from "../../../ai";
import { ArticleWS } from "../connections";
import { ArticleRepository, type WorkflowMetadataDto } from "../db";
import { buildUserMessage } from "../messages";
import { PromptRepository } from "../prompts";
import { SettingsRepository } from "../settings";
import {
  createStepStatus,
  measureDuration,
  sleep,
  updateStepStatus,
} from "../utils";
import { createLinterRegistry, lintWithRetry } from "./linter-utils";
import {
  ACTIVE_MODELS,
  type ArticleWriterData,
  type CompletionTracker,
  type ModelKey,
  type RunOptions,
  type WritingPlanData,
} from "./model";

export const ArticleWriterService = { run };

// Retry configuration
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS = [2000, 4000]; // Exponential backoff: 2s, 4s
const STEP = 4;

async function run(workflowId: string, options?: RunOptions) {
  const { skipCache = false, userId, abortSignal } = options ?? {};

  // BUG1/BUG4: Derive active models at request time, not module load time
  const runtimeActiveModels = ACTIVE_MODELS as readonly ModelKey[];

  let modelsToRun: ModelKey[] = [...runtimeActiveModels];
  if (userId) {
    const settings = await SettingsRepository.get(userId);
    const configured = settings.step4Models as ModelKey[];
    const filtered = configured.filter((m) => runtimeActiveModels.includes(m));
    const deactivated = configured.filter(
      (m) => !runtimeActiveModels.includes(m),
    );
    if (deactivated.length > 0) {
      console.warn(
        `[Step4] Configured models filtered out (inactive): ${deactivated.join(", ")}`,
      );
    }
    modelsToRun = filtered;
  }

  if (modelsToRun.length === 0) {
    throw new Error("No active models configured for Step 4 article writing");
  }

  const stepStatus = createStepStatus(workflowId, STEP, {
    message: `Starting parallel article generation with ${modelsToRun.length} model${modelsToRun.length > 1 ? "s" : ""}...`,
  });

  // Shared completion tracker
  const completionTracker: CompletionTracker = {
    succeeded: new Set<ModelKey>(),
    failed: new Set<ModelKey>(),
    stepCompleted: false,
  };

  // Function to check and update step status when all models are done
  const checkAndUpdateStepStatus = async () => {
    const totalResolved =
      completionTracker.succeeded.size + completionTracker.failed.size;

    console.log(
      `[checkAndUpdateStepStatus] succeeded: ${completionTracker.succeeded.size}, failed: ${completionTracker.failed.size}, total: ${totalResolved}/${modelsToRun.length}, stepCompleted: ${completionTracker.stepCompleted}`,
    );

    // Only proceed if all models have resolved and we haven't already marked complete
    // BUG2: Set flag synchronously before any await to prevent double-entry
    if (
      totalResolved === modelsToRun.length &&
      !completionTracker.stepCompleted
    ) {
      completionTracker.stepCompleted = true; // atomic guard — no await before this point

      const successCount = completionTracker.succeeded.size;
      const failureCount = completionTracker.failed.size;

      if (successCount === modelsToRun.length) {
        await updateStepStatus(
          stepStatus,
          "complete",
          `All ${modelsToRun.length} models completed successfully.`,
        );
      } else if (successCount > 0) {
        await updateStepStatus(
          stepStatus,
          "complete",
          `${successCount}/${modelsToRun.length} models completed. ${failureCount} failed after retries.`,
        );
      } else {
        await updateStepStatus(
          stepStatus,
          "error",
          "All models failed after maximum retries.",
        );
      }

      console.log(
        `[checkAndUpdateStepStatus] Step updated to: ${stepStatus.status}`,
      );
    }
  };

  try {
    console.log(`[Step4] Starting run() for workflow ${workflowId}`);
    console.log(`[Step4] Models to run: ${modelsToRun.join(", ")}`);

    await ArticleRepository.addStep(stepStatus);
    ArticleWS.broadcastEvent(
      workflowId,
      buildStepUpdate(workflowId, String(STEP), "running", stepStatus.message),
    );

    // Fetch all required data from Redis
    console.log(`[Step4] Fetching metadata...`);
    const metadata = await ArticleRepository.getMetadata(workflowId);
    console.log(`[Step4] Metadata fetched:`, {
      title: metadata.title?.slice(0, 30),
      wordCount: metadata.wordCount,
    });

    console.log(`[Step4] Fetching researcher data...`);
    const researcherData = await ArticleRepository.getStepData<ResearcherData>(
      workflowId,
      2,
    );
    console.log(
      `[Step4] Researcher data fetched: ${researcherData?.report?.length ?? 0} chars`,
    );

    console.log(`[Step4] Fetching writing plan...`);
    const writingPlanData =
      await ArticleRepository.getStepData<WritingPlanData>(workflowId, 3);
    console.log(
      `[Step4] Writing plan fetched: ${writingPlanData?.data?.structure?.length ?? 0} chars`,
    );

    console.log(`[Step4] Starting parallel model generation...`);

    // Validate inputs before spending LLM tokens
    if (!researcherData?.report) {
      throw new Error("Research data missing — run Step 2 first");
    }
    if (!writingPlanData?.data?.structure) {
      throw new Error("Writing plan missing — run Step 3 first");
    }

    // Run selected models in parallel WITH retry logic
    await Promise.allSettled(
      modelsToRun.map((modelKey) =>
        writeArticleWithRetry({
          workflowId,
          modelKey,
          completionTracker,
          checkAndUpdateStepStatus,
          skipCache,
          articleStructure: writingPlanData?.data?.structure ?? "",
          metadata,
          researchReport: researcherData?.report ?? "",
          abortSignal,
        }),
      ),
    );

    // Ensure final status is updated (in case checkAndUpdateStepStatus wasn't called)
    if (!completionTracker.stepCompleted) {
      await checkAndUpdateStepStatus();
    }

    // Throw if all failed
    if (completionTracker.succeeded.size === 0) {
      throw new Error("All models failed to generate article");
    }
  } catch (e) {
    if (!completionTracker.stepCompleted) {
      await updateStepStatus(
        stepStatus,
        "error",
        e instanceof Error ? e.message : "Article Writer errored.",
      );
    }

    throw new Error("Article Writer errored.", { cause: e });
  }
}

interface WriteArticleWithRetryParams {
  workflowId: string;
  modelKey: ModelKey;
  completionTracker: CompletionTracker;
  checkAndUpdateStepStatus: () => Promise<void>;
  skipCache: boolean;
  articleStructure: string;
  metadata: WorkflowMetadataDto;
  researchReport: string;
  abortSignal?: AbortSignal;
}

/**
 * Wrapper with retry logic and exponential backoff.
 * Attempts up to MAX_ATTEMPTS times before giving up.
 * Updates completion tracker and checks if all models are done.
 */
async function writeArticleWithRetry(
  params: WriteArticleWithRetryParams,
): Promise<{ modelKey: ModelKey; data: ArticleWriterData }> {
  const {
    workflowId,
    modelKey,
    completionTracker,
    checkAndUpdateStepStatus,
    skipCache,
    articleStructure,
    metadata,
    researchReport,
    abortSignal,
  } = params;

  console.log(
    `[Step4:${modelKey}] writeArticleWithRetry called, skipCache=${skipCache}`,
  );

  // Check for cache hit - skip generation if data already exists (unless skipCache is true)
  if (!skipCache) {
    console.log(`[Step4:${modelKey}] Checking cache...`);
    const hasCachedData = await ArticleRepository.hasModelStepData(
      workflowId,
      STEP,
      modelKey,
    );
    console.log(`[Step4:${modelKey}] Cache exists: ${hasCachedData}`);

    if (hasCachedData) {
      try {
        console.log(`[Step4:${modelKey}] Loading cached data...`);
        const cachedData =
          await ArticleRepository.getModelStepData<ArticleWriterData>(
            workflowId,
            STEP,
            modelKey,
          );

        // BUG3: Validate cached data shape before trusting it
        if (!cachedData?.data?.article) {
          console.warn(
            `[Step4:${modelKey}] Cached data missing required fields, proceeding with generation`,
          );
          throw new Error("Invalid cached data shape");
        }

        console.log(
          `[Step4:${modelKey}] Cached data loaded, skipping generation`,
        );

        // Broadcast skipped status
        const skippedStatus = createStepStatus(workflowId, STEP, {
          status: "complete",
          message: `${modelKey} skipped - using cached data.`,
          modelKey,
        });
        ArticleWS.broadcastEvent(
          workflowId,
          buildStepUpdate(
            workflowId,
            `${STEP}.${modelKey}`,
            "complete",
            skippedStatus.message,
          ),
        );

        // Mark as succeeded and check if all done
        completionTracker.succeeded.add(modelKey);
        await checkAndUpdateStepStatus();

        return { modelKey, data: cachedData };
      } catch (error) {
        // Cache read failed, proceed with generation
        console.warn(
          `[Step4:${modelKey}] Cache read failed, proceeding with generation:`,
          error,
        );
      }
    }
  } else {
    console.log(
      `[Step4:${modelKey}] Cache skip enabled, proceeding to generation`,
    );
  }

  let lastError: Error | null = null;

  console.log(
    `[Step4:${modelKey}] Starting generation attempts (max ${MAX_ATTEMPTS})...`,
  );

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      console.log(`[Step4:${modelKey}] Attempt ${attempt}/${MAX_ATTEMPTS}`);

      // Broadcast attempt status
      const attemptMessage =
        attempt === 1
          ? `Generating with ${modelKey}...`
          : `Retrying ${modelKey} (attempt ${attempt}/${MAX_ATTEMPTS})...`;

      const modelStatus = createStepStatus(workflowId, STEP, {
        status: "running",
        message: attemptMessage,
        modelKey,
      });
      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(
          workflowId,
          `${STEP}.${modelKey}`,
          "running",
          modelStatus.message,
        ),
      );

      console.log(`[Step4:${modelKey}] Calling writeArticleWithModel...`);

      // Attempt generation
      const result = await writeArticleWithModel({
        workflowId,
        modelKey,
        articleStructure,
        metadata,
        researchReport,
        abortSignal,
      });

      // Mark as succeeded and check if all done
      completionTracker.succeeded.add(modelKey);
      await checkAndUpdateStepStatus();

      return result;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(
        `Article Writer [${modelKey}] attempt ${attempt}/${MAX_ATTEMPTS} failed:`,
        lastError.message,
      );

      // If not the last attempt, wait before retrying
      if (attempt < MAX_ATTEMPTS) {
        const delay =
          RETRY_DELAYS[attempt - 1] || RETRY_DELAYS[RETRY_DELAYS.length - 1];

        // Broadcast retry status
        const retryStatus = createStepStatus(workflowId, STEP, {
          status: "pending",
          message: `${modelKey} failed. Retrying in ${delay / 1000}s...`,
          modelKey,
        });
        ArticleWS.broadcastEvent(
          workflowId,
          buildStepUpdate(
            workflowId,
            `${STEP}.${modelKey}`,
            "pending",
            retryStatus.message,
          ),
        );

        if (abortSignal?.aborted) throw new Error("Workflow cancelled");
        await sleep(delay);
        if (abortSignal?.aborted) throw new Error("Workflow cancelled");
      }
    }
  }

  // All attempts exhausted - mark as failed and check if all done
  completionTracker.failed.add(modelKey);
  await checkAndUpdateStepStatus();

  // Broadcast final error for this model
  const errorStatus = createStepStatus(workflowId, STEP, {
    status: "error",
    message: `${modelKey} failed after ${MAX_ATTEMPTS} attempts: ${lastError?.message || "Unknown error"}`,
    modelKey,
  });
  ArticleWS.broadcastEvent(
    workflowId,
    buildStepUpdate(
      workflowId,
      `${STEP}.${modelKey}`,
      "error",
      errorStatus.message,
    ),
  );

  throw (
    lastError || new Error(`${modelKey} failed after ${MAX_ATTEMPTS} attempts`)
  );
}

interface WriteArticleWithModelParams {
  workflowId: string;
  modelKey: ModelKey;
  articleStructure: string;
  metadata: WorkflowMetadataDto;
  researchReport: string;
  abortSignal?: AbortSignal;
}

/**
 * Core generation function (single attempt, no retry).
 * Uses PromptRepository for templates and buildUserMessage for context.
 */
async function writeArticleWithModel(
  params: WriteArticleWithModelParams,
): Promise<{ modelKey: ModelKey; data: ArticleWriterData }> {
  const {
    workflowId,
    modelKey,
    articleStructure,
    metadata,
    researchReport,
    abortSignal,
  } = params;

  const modelConfig = MODELS[modelKey];
  const provider = getProvider(modelConfig.provider);

  // Initialize linter registry once per call
  const linterRegistry = createLinterRegistry();

  console.log(`\n${"=".repeat(60)}`);
  console.log(`[Step4:${modelKey}] STARTING ARTICLE GENERATION`);
  console.log(`${"=".repeat(60)}`);
  console.log(`[Step4:${modelKey}] Config:`, {
    model: modelConfig.id,
    provider: modelConfig.provider,
    wordCountTarget: {
      min: metadata.wordCount?.min,
      max: metadata.wordCount?.max,
    },
    title:
      metadata.title?.slice(0, 50) + (metadata.title?.length > 50 ? "..." : ""),
  });

  const { result, durationMs } = await measureDuration(async () => {
    // Phase 1: Write the article
    console.log(`\n[Step4:${modelKey}] ── PHASE 1: ARTICLE GENERATION ──`);
    const phase1Start = Date.now();

    // Get writer template and render with metadata variables
    const writerTemplate = await PromptRepository.getOrDefault(
      workflowId,
      4,
      "writer",
    );
    const writerPrompt = await PromptRepository.renderWithBrand(writerTemplate, {
      title: metadata.title,
      keywords: metadata.keywords,
      description: metadata.description,
      tags: metadata.tags,
      wordCountMin: metadata.wordCount?.min,
      wordCountMax: metadata.wordCount?.max,
    });

    // Build user message with precomputed data and context files
    const writerMessage = await buildUserMessage({
      workflowId,
      stepNumber: 4,
      mainPrompt: writerPrompt,
      precomputedData: {
        "Research Report": researchReport,
        "Article Structure": articleStructure,
      },
    });

    console.log(`[Step4:${modelKey}] Calling LLM for article generation...`);
    const { text: article } = await generateText({
      model: provider(modelConfig.id),
      messages: [writerMessage],
      abortSignal,
    });

    const rawWordCount = countWords(article).words;
    console.log(`[Step4:${modelKey}] ✓ Article generated:`, {
      wordCount: rawWordCount,
      charCount: article.length,
      duration: `${Date.now() - phase1Start}ms`,
    });

    // Phase 1.5: Lint and format the article
    const lintResult = await lintWithRetry(article, linterRegistry);

    // Use formatted text for editor (fixes applied)
    let articleForEditor = lintResult.formattedText;

    // Phase 1.6: Trim if over word count limit
    const wordCountMax = metadata.wordCount?.max;
    const wordCountMin = metadata.wordCount?.min;
    if (wordCountMax) {
      const currentWords = countWords(articleForEditor).words;
      if (currentWords > wordCountMax) {
        const trimStart = Date.now();
        try {
          const { text: trimmed } = await generateText({
            model: provider(modelConfig.id),
            messages: [
              {
                role: "user",
                content: `The following article is ${currentWords} words, but the hard limit is ${wordCountMax} words (target: ${wordCountMin ?? wordCountMax - 500}–${wordCountMax} words).

Trim the article to fit within ${wordCountMax} words while preserving all headings, the introduction, and the conclusion. Remove or shorten the weakest body sections first. Do NOT add any new content. Return ONLY the trimmed article in markdown — no commentary.

<article>
${articleForEditor}
</article>`,
              },
            ],
            abortSignal,
          });
          const trimmedWords = countWords(trimmed).words;
          articleForEditor = trimmed;
          if (trimmedWords > wordCountMax) {
            console.warn(
              `[Step4:${modelKey}] Trim didn't reach target: ${currentWords} → ${trimmedWords} (max: ${wordCountMax})`,
            );
          }
        } catch (err) {
          console.warn(
            `[Step4:${modelKey}] Trim pass failed, using original:`,
            err,
          );
        }
      }
    }

    // Capture initial snapshot before edits (for audit trail)
    const initialSnapshot: ArticleSnapshot = {
      text: articleForEditor,
      wordCount: countWords(articleForEditor).words,
      timestamp: Date.now(),
    };

    // Final lint pass - ensure formatting is the absolute last step before returning
    const finalLintResult = await lintWithRetry(
      articleForEditor,
      linterRegistry,
    );

    // Build simplified audit trail (edit loop removed)
    const finalWordCount = countWords(finalLintResult.formattedText).words;
    const audit = {
      initialSnapshot,
      events: [] as [],
      unresolvedIssues: [] as [],
      summary: {
        editsApplied: 0,
        editsSkipped: 0,
        editsRolledBack: 0,
        hitLimit: false,
        initialWordCount: initialSnapshot.wordCount,
        finalWordCount,
      },
    };

    return { text: finalLintResult.formattedText, audit };
  });

  console.log(
    `[Step4:${modelKey}] Done: ${result.audit.summary.finalWordCount} words, ${durationMs}ms`,
  );

  const { text, audit } = result;

  const data: ArticleWriterData = {
    data: { article: text, audit },
  };

  // Store per-model data in Redis
  await ArticleRepository.setModelStepData(workflowId, STEP, modelKey, data);

  // Broadcast model-specific "complete" status
  const completeStatus = createStepStatus(workflowId, STEP, {
    status: "complete",
    message: `${modelKey} generation complete.`,
    modelKey,
  });
  ArticleWS.broadcastEvent(
    workflowId,
    buildStepUpdate(
      workflowId,
      `${STEP}.${modelKey}`,
      "complete",
      completeStatus.message,
    ),
  );

  return { modelKey, data };
}
