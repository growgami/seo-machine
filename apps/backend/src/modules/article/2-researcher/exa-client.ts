import { env } from "../../../env";

const EXA_BASE_URL = "https://api.exa.ai";

export type ExaResearchStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "canceled";

export interface ExaResearchResponse {
  researchId: string;
  status: ExaResearchStatus;
  instructions: string;
  model: "exa-research";
  output?: { content: string };
  costDollars?: {
    total: number;
    numSearches: number;
    numPages: number;
    reasoningTokens: number;
  };
  createdAt?: number;
  finishedAt?: number;
  error?: string;
}

export interface CreateResearchTaskParams {
  instructions: string;
}

export interface PollOptions {
  intervalMs?: number;
  maxAttempts?: number;
  onStatusUpdate?: (status: ExaResearchStatus) => void;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${EXA_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "x-api-key": env.EXA_API_KEY,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Exa API error (${response.status}): ${error}`);
  }

  return response.json() as Promise<T>;
}

async function createResearchTask(
  params: CreateResearchTaskParams,
): Promise<ExaResearchResponse> {
  return request<ExaResearchResponse>("/research/v1", {
    method: "POST",
    body: JSON.stringify({
      instructions: params.instructions,
      model: "exa-research",
    }),
  });
}

async function getResearchTask(
  researchId: string,
): Promise<ExaResearchResponse> {
  return request<ExaResearchResponse>(`/research/v1/${researchId}`);
}

async function pollUntilComplete(
  researchId: string,
  options: PollOptions = {},
): Promise<ExaResearchResponse> {
  const { intervalMs = 5000, maxAttempts = 120, onStatusUpdate } = options;

  let attempts = 0;
  let lastStatus: ExaResearchStatus | null = null;

  while (attempts < maxAttempts) {
    console.log(
      `total time: ${(attempts * intervalMs) / 1000}s (${attempts}/${maxAttempts})`,
    );
    const task = await getResearchTask(researchId);

    if (task.status !== lastStatus) {
      lastStatus = task.status;
      onStatusUpdate?.(task.status);
    }

    if (task.status === "completed") {
      return task;
    }

    if (task.status === "failed" || task.status === "canceled") {
      throw new Error(
        `Research task ${task.status}: ${task.error || "Unknown error"}`,
      );
    }

    attempts++;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error(`Research task timed out after ${maxAttempts} attempts`);
}

export const ExaClient = {
  createResearchTask,
  getResearchTask,
  pollUntilComplete,
};
