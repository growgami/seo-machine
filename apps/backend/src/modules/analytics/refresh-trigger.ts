import type { DecayedArticle } from "./decay-detector";

export interface RefreshJob {
  slug: string;
  mode: "refresh";
  priority: number;
  reason: string;
  triggeredAt: string;
}

export interface RefreshTriggerResult {
  queued: RefreshJob[];
  skipped: string[];
}

/**
 * Contract for pipeline integration.
 * Real implementation wires into the article pipeline orchestrator
 * (e.g., POST /pipeline/jobs or enqueue via Redis).
 */
export type PipelineEnqueueFn = (job: RefreshJob) => Promise<void>;

// Default stub — replace with real orchestrator call
const defaultEnqueue: PipelineEnqueueFn = async (job) => {
  console.log(`[RefreshTrigger] Would enqueue refresh job for: ${job.slug}`, {
    dropPercent: job.priority,
    mode: job.mode,
  });
};

export async function triggerRefreshForDecayedArticles(
  articles: DecayedArticle[],
  enqueue: PipelineEnqueueFn = defaultEnqueue,
): Promise<RefreshTriggerResult> {
  const queued: RefreshJob[] = [];
  const skipped: string[] = [];

  for (const article of articles) {
    if (!article.slug) {
      skipped.push(article.slug || "(no slug)");
      continue;
    }

    const job: RefreshJob = {
      slug: article.slug,
      mode: "refresh",
      priority: Math.round(article.dropPercent),
      reason: `Traffic dropped ${article.dropPercent.toFixed(1)}% (${article.previousViews} → ${article.currentViews} views)`,
      triggeredAt: new Date().toISOString(),
    };

    await enqueue(job);
    queued.push(job);
  }

  return { queued, skipped };
}
