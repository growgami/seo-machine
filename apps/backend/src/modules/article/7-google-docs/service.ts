import type { ArticleAssessmentData } from "../5-assessment/model";
import type { ArticleWriterData } from "../4-article-writer/model";
import type { FactCheckerData } from "../6-fact-checker/model";

import { ArticleRepository } from "../db";
import { GoogleDocsClient } from "./docs-client";
import type { GoogleDocsExportData } from "./model";

export const GoogleDocsExportService = {
  async run(
    workflowId: string,
    opts?: { abortSignal?: AbortSignal },
  ): Promise<GoogleDocsExportData> {
    // Check configuration
    if (!GoogleDocsClient.isConfigured()) {
      console.log(
        `[GoogleDocsExport] Skipping — GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_DOCS_FOLDER_ID not configured`,
      );
      return { status: "skipped" };
    }

    try {
      const metadata = await ArticleRepository.getMetadata(workflowId);
      const title = metadata?.title || "Untitled Article";

      // Get the winning article — prefer step 6 data (has articleContent), fallback to step 4/5
      let articleMarkdown: string;

      const hasStep6 = await ArticleRepository.hasStepData(workflowId, 6);
      if (hasStep6) {
        const factCheckerData =
          await ArticleRepository.getStepData<FactCheckerData>(workflowId, 6);
        if (factCheckerData?.data?.articleContent) {
          articleMarkdown = factCheckerData.data.articleContent;
        } else {
          articleMarkdown = await getWinnerArticle(workflowId);
        }
      } else {
        articleMarkdown = await getWinnerArticle(workflowId);
      }

      if (opts?.abortSignal?.aborted) throw new Error("Workflow cancelled");

      // Create the Google Doc
      const { documentId, documentUrl } =
        await GoogleDocsClient.createDocument(title);

      // Insert content (converter handles images inline)
      await GoogleDocsClient.insertContent(documentId, articleMarkdown);

      console.log(`[GoogleDocsExport] Created doc: ${documentUrl}`);

      return {
        documentId,
        documentUrl,
        folderId: undefined,
        status: "created",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(`[GoogleDocsExport] Error: ${message}`);
      try {
        const Sentry = await import("@sentry/bun");
        Sentry.captureException(error);
      } catch {
        // Sentry not available
      }
      return {
        status: "error",
        error: message,
      };
    }
  },
};

async function getWinnerArticle(workflowId: string): Promise<string> {
  const assessmentData =
    await ArticleRepository.getStepData<ArticleAssessmentData>(workflowId, 5);
  if (!assessmentData?.data?.comparison?.winner) {
    throw new Error(`No assessment winner found for workflow: ${workflowId}`);
  }
  const winnerModelKey = assessmentData.data.comparison.winner;

  const articleData =
    await ArticleRepository.getAllModelStepData<ArticleWriterData>(
      workflowId,
      4,
      [winnerModelKey],
    );

  const article = articleData[winnerModelKey]?.data?.article;
  if (!article) {
    throw new Error(`Winner article not found for model: ${winnerModelKey}`);
  }
  return article;
}
