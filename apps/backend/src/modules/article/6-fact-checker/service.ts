import type { ArticleWriterData } from "../4-article-writer/model";
import type { ArticleAssessmentData } from "../5-assessment/model";
import type { FactCheckerData } from "./model";
import { buildStepUpdate } from "@seo-machine/ws/features/article";

import { CoreFactChecker } from "../../fact-checker/core";
import { ArticleWS } from "../connections";
import { ArticleRepository } from "../db";
import { runStep } from "../utils";

export const ArticleFactCheckerService = { run };

const STEP = 6;

interface FactCheckerRunOptions {
  abortSignal?: AbortSignal;
}

async function run(workflowId: string, options?: FactCheckerRunOptions) {
  const { abortSignal } = options ?? {};

  await runStep(
    {
      workflowId,
      step: STEP,
      runningMessage: "Starting fact-checking process...",
      completeMessage: "Fact-checking complete.",
    },
    async (ctx) => {
      // 1. Get winner article from Step 5
      ctx.updateMessage("Retrieving winning article...");

      const assessmentData =
        await ArticleRepository.getStepData<ArticleAssessmentData>(
          workflowId,
          5,
        );
      if (!assessmentData?.data?.comparison?.winner) {
        throw new Error("Assessment data missing — run Step 5 first");
      }

      const winnerModelKey = assessmentData.data.comparison.winner;
      const metadata = await ArticleRepository.getMetadata(workflowId);

      // Get winner's article from Step 4
      const articleData =
        await ArticleRepository.getAllModelStepData<ArticleWriterData>(
          workflowId,
          4,
          [winnerModelKey],
        );

      const winnerArticle = articleData[winnerModelKey]?.data.article;

      if (!winnerArticle) {
        throw new Error(
          `Winner article not found for model: ${winnerModelKey}`,
        );
      }

      // 2. Extract facts from article (in chunks for comprehensive coverage)
      ctx.updateMessage(
        "Extracting factual claims from article (processing in chunks)...",
      );

      const rawFacts = await CoreFactChecker.extractFacts(
        winnerArticle,
        metadata.title,
        { abortSignal, onProgress: ctx.updateMessage },
      );

      // 3. Validate extracted facts - filter out those where sourceSpan not found in article
      const extractedFacts = CoreFactChecker.validateExtraction(
        winnerArticle,
        rawFacts,
      );

      ctx.updateMessage(
        `Extracted ${rawFacts.length} claims, ${extractedFacts.length} validated. Starting verification...`,
      );

      // 4. Verify facts in batches to avoid API rate limits
      const verifiedFacts = await CoreFactChecker.verifyAll(extractedFacts, {
        abortSignal,
        onProgress: ctx.updateMessage,
      });

      // 5. Calculate summary statistics
      ctx.updateMessage("Calculating accuracy metrics...");

      const summary = CoreFactChecker.calculateSummary(verifiedFacts);

      // 6. Store results
      const factCheckerData: FactCheckerData = {
        data: {
          articleModelKey: winnerModelKey,
          articleTitle: metadata.title,
          articleContent: winnerArticle, // Store for frontend highlighting
          facts: verifiedFacts,
          summary,
          generatedAt: Date.now(),
        },
        usage: {
          durationMs: 0, // Updated by runStep
        },
      };

      await ArticleRepository.setStepData(workflowId, STEP, factCheckerData);

      // 7. Broadcast summary
      const summaryMessage = `\u2713 Verified ${summary.totalFacts} facts | ${summary.trueCount} True | ${summary.falseCount} False | Accuracy: ${summary.overallAccuracyScore.toFixed(1)}%`;

      ArticleWS.broadcastEvent(
        workflowId,
        buildStepUpdate(workflowId, String(STEP), "complete", summaryMessage),
      );
    },
  );
}
