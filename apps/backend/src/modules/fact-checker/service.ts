import { CoreFactChecker } from "./core";
import { FactCheckerWS } from "./connections";
import type { FactCheckerEvent } from "./connections";
import type { FactCheckerResults, FactVerification } from "./model";

const BATCH_SIZE = 10;

export const StandaloneFactCheckerService = {
  run,
};

/**
 * Orchestrate the full fact check lifecycle for a standalone run.
 * Broadcasts granular progress updates to connected WebSocket clients.
 */
async function run(
  runId: string,
  articleContent: string,
  title: string,
  abortSignal?: AbortSignal,
): Promise<void> {
  try {
    // Phase 1: Extract facts
    broadcastEvent(runId, {
      type: "status",
      runId,
      payload: { status: "extracting", message: "Extracting factual claims..." },
    });

    const rawFacts = await CoreFactChecker.extractFacts(articleContent, title, {
      abortSignal,
      onProgress: (message) => {
        broadcastEvent(runId, {
          type: "progress",
          runId,
          payload: { message },
        });
      },
    });

    // Phase 2: Validate extraction
    const extractedFacts = CoreFactChecker.validateExtraction(
      articleContent,
      rawFacts,
    );

    broadcastEvent(runId, {
      type: "extraction",
      runId,
      payload: { totalFacts: extractedFacts.length },
    });

    // Phase 3: Verify facts with per-fact broadcasting
    broadcastEvent(runId, {
      type: "status",
      runId,
      payload: { status: "verifying", message: "Verifying factual claims..." },
    });

    const verifiedFacts: FactVerification[] = [];

    // Replicate batch loop from CoreFactChecker.verifyAll to broadcast per-fact results
    for (let i = 0; i < extractedFacts.length; i += BATCH_SIZE) {
      const batch = extractedFacts.slice(i, i + BATCH_SIZE);

      broadcastEvent(runId, {
        type: "progress",
        runId,
        payload: {
          message: `Processing facts ${i + 1}-${Math.min(i + BATCH_SIZE, extractedFacts.length)} of ${extractedFacts.length}...`,
        },
      });

      // Process batch in parallel
      const batchPromises = batch.map((fact, batchIndex) =>
        CoreFactChecker.verifyFact(fact, i + batchIndex, extractedFacts.length, {
          abortSignal,
        }),
      );

      const batchResults = await Promise.allSettled(batchPromises);

      // Process results and broadcast each verification
      for (let j = 0; j < batchResults.length; j++) {
        const result = batchResults[j];
        const factIndex = i + j;

        let verification: FactVerification;

        if (result.status === "fulfilled") {
          verification = result.value;
        } else {
          console.error(
            `Verification failed for fact ${factIndex + 1}:`,
            result.reason,
          );
          verification = {
            fact: extractedFacts[factIndex],
            status: "Unverifiable",
            reasoning: "Verification failed due to technical error",
            sources: [],
            confidence: 0,
            verifiedAt: Date.now(),
          };
        }

        verifiedFacts.push(verification);

        // Broadcast individual fact verification result
        broadcastEvent(runId, {
          type: "verification",
          runId,
          payload: {
            factIndex,
            total: extractedFacts.length,
            verification,
          },
        });
      }
    }

    // Phase 4: Calculate summary
    const summary = CoreFactChecker.calculateSummary(verifiedFacts);

    // Phase 5: Build final results
    const results: FactCheckerResults = {
      facts: verifiedFacts,
      summary,
      generatedAt: Date.now(),
    };

    // Broadcast completion
    broadcastEvent(runId, {
      type: "complete",
      runId,
      payload: { results },
    });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "Fact check cancelled"
        : error instanceof Error
          ? error.message
          : "Unknown error occurred";

    broadcastEvent(runId, {
      type: "error",
      runId,
      payload: { message },
    });
  } finally {
    FactCheckerWS.cleanupRun(runId);
  }
}

/**
 * Helper to broadcast a fact checker event.
 */
function broadcastEvent(runId: string, event: FactCheckerEvent): void {
  FactCheckerWS.broadcast(runId, event);
}
