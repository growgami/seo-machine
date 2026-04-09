import { env } from "../../../env";

export type ResearchStatus = "processing" | "completed" | "failed";

export interface PerplexityResearchResponse {
  run_id: string;
  status: ResearchStatus;
  output?: {
    type: "json";
    content: Record<string, unknown>;
    basis: FieldBasis[];
  };
  created_at?: string;
  completed_at?: string;
  error?: string;
}

export interface FieldBasis {
  field: string;
  citations: Array<{
    url: string;
    title?: string;
    excerpts: string[];
  }>;
  reasoning: string;
  confidence: "high" | "medium" | "low";
}

export interface CreateTaskParams {
  input: string;
}

export interface ProgressUpdate {
  pagesRead: number | null;
  pagesConsidered: number | null;
  currentActivity: string | null;
  progressMeter: number;
}

export interface StreamOptions {
  onProgress: (update: ProgressUpdate) => void;
  signal?: AbortSignal;
}

interface PerplexityMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface PerplexityChoice {
  message: {
    role: string;
    content: string;
  };
}

interface PerplexityResponse {
  id: string;
  model: string;
  choices: PerplexityChoice[];
  citations?: string[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Research using Perplexity's sonar-deep-research model.
 * Returns structured content + citations in a format compatible with
 * the existing ResearcherData interface.
 */
async function createAndRunResearch(
  params: CreateTaskParams,
  options?: { signal?: AbortSignal },
): Promise<PerplexityResearchResponse> {
  if (!env.PERPLEXITY_API_KEY) {
    throw new Error("PERPLEXITY_API_KEY is not configured");
  }

  const messages: PerplexityMessage[] = [
    {
      role: "system",
      content: `You are a deep research assistant for a fintech learn center.
Produce a comprehensive, well-structured research report in JSON format.
The report should include sections with factual data, statistics, expert quotes,
and actionable insights. Each section should have a title and detailed content.
Return valid JSON with this structure:
{
  "sections": [
    { "title": "Section Title", "content": "Detailed content..." }
  ],
  "key_statistics": ["stat1", "stat2"],
  "expert_insights": ["insight1", "insight2"],
  "market_trends": ["trend1", "trend2"],
  "summary": "Overall research summary"
}`,
    },
    {
      role: "user",
      content: params.input,
    },
  ];

  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.PERPLEXITY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sonar-deep-research",
      messages,
      return_citations: true,
    }),
    signal: options?.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(300_000)])
      : AbortSignal.timeout(300_000), // 5-minute hard cap
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Perplexity API error (${response.status}): ${error}`);
  }

  const data = (await response.json()) as PerplexityResponse;
  const runId = data.id || `pplx-${Date.now()}`;
  const content = data.choices[0]?.message?.content ?? "";

  if (!content) {
    throw new Error(
      `Perplexity returned empty response (status ${response.status})`,
    );
  }

  // Parse the response content as JSON, falling back to raw text
  let parsedContent: Record<string, unknown>;
  try {
    // Strip markdown code fences if present
    const cleaned = content
      .replace(/^```json\s*\n?/i, "")
      .replace(/\n?```\s*$/i, "")
      .trim();
    parsedContent = JSON.parse(cleaned);
  } catch {
    parsedContent = {
      sections: [{ title: "Research Report", content }],
      summary: content.slice(0, 500),
    };
  }

  // Convert Perplexity citations to FieldBasis format
  const basis: FieldBasis[] = (data.citations ?? []).map(
    (url: string, i: number) => ({
      field: `citation_${i + 1}`,
      citations: [
        {
          url,
          title: url,
          excerpts: [],
        },
      ],
      reasoning: `Source ${i + 1} from Perplexity deep research`,
      confidence: "high" as const,
    }),
  );

  return {
    run_id: runId,
    status: "completed",
    output: {
      type: "json",
      content: parsedContent,
      basis,
    },
    completed_at: new Date().toISOString(),
  };
}

/**
 * No-op stream for Perplexity (it's a single request, not SSE).
 * We still call onProgress once for compatibility.
 */
async function streamProgressEvents(
  _runId: string,
  options: StreamOptions,
): Promise<void> {
  options.onProgress({
    pagesRead: null,
    pagesConsidered: null,
    currentActivity: "Perplexity deep research in progress...",
    progressMeter: 50,
  });
}

export const PerplexityResearchClient = {
  createAndRunResearch,
  streamProgressEvents,
};
