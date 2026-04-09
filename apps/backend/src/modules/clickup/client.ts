// ClickUp API v2 client

import type { ClickUpTask, ClickUpTaskListResponse } from "./types";

const BASE_URL = "https://api.clickup.com/api/v2";

export class ClickUpClient {
  constructor(private apiKey: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(`${BASE_URL}${path}`, {
        ...init,
        headers: {
          Authorization: this.apiKey,
          "Content-Type": "application/json",
          ...init?.headers,
        },
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("Retry-After") || "5");
        const waitMs = Math.max(retryAfter, 1) * 1000;
        console.warn(
          `[ClickUp] Rate limited, waiting ${waitMs}ms (attempt ${attempt + 1}/3)`,
        );
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(
          `ClickUp API ${res.status}: ${res.statusText} — ${body}`,
        );
      }

      return res.json() as Promise<T>;
    }
    throw lastError ?? new Error("ClickUp API: max retries exceeded (429)");
  }

  /** Get tasks from a list, optionally filtered by status */
  async getListTasks(
    listId: string,
    options: { statuses?: string[]; limit?: number } = {},
  ): Promise<ClickUpTask[]> {
    const params = new URLSearchParams();
    if (options.limit) params.set("limit", String(options.limit));
    if (options.statuses) {
      for (const s of options.statuses) {
        params.append("statuses[]", s);
      }
    }

    const qs = params.toString();
    const path = `/list/${listId}/task${qs ? `?${qs}` : ""}`;
    const data = await this.request<ClickUpTaskListResponse>(path);
    return data.tasks;
  }

  /** Get a single task by ID */
  async getTask(taskId: string): Promise<ClickUpTask> {
    return this.request<ClickUpTask>(`/task/${taskId}`);
  }

  /** Update a task's status */
  async updateTaskStatus(taskId: string, status: string): Promise<void> {
    await this.request(`/task/${taskId}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
  }

  /** Add a comment to a task */
  async addComment(taskId: string, commentText: string): Promise<void> {
    await this.request(`/task/${taskId}/comment`, {
      method: "POST",
      body: JSON.stringify({ comment_text: commentText }),
    });
  }
}
