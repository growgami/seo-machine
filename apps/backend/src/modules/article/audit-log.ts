import { redis } from "bun";

const AUDIT_KEY = (workflowId: string) => `article:${workflowId}:audit`;
const AUDIT_TTL = 30 * 24 * 60 * 60; // 30 days

interface AuditEntry {
  timestamp: string;
  event: string;
  step?: number;
  modelKey?: string;
  score?: number;
  maxScore?: number;
  userId?: string;
  details?: string;
}

export const AuditLog = {
  /** Atomic append via Redis list — no read-modify-write race */
  async append(
    workflowId: string,
    entry: Omit<AuditEntry, "timestamp">,
  ): Promise<void> {
    const key = AUDIT_KEY(workflowId);
    const stamped = { ...entry, timestamp: new Date().toISOString() };
    await redis.rpush(key, JSON.stringify(stamped));
    await redis.expire(key, AUDIT_TTL);
  },

  async get(workflowId: string): Promise<AuditEntry[]> {
    const key = AUDIT_KEY(workflowId);
    // Handle migration: old STRING keys from pre-RPUSH era
    const keyType = await redis.type(key);
    if (keyType === "string") {
      const data = await redis.get(key);
      return data ? JSON.parse(data as string) : [];
    }
    const items = await redis.lrange(key, 0, -1);
    return items.map((item) => JSON.parse(item as string));
  },

  async logStepComplete(
    workflowId: string,
    step: number,
    details?: string,
  ): Promise<void> {
    await this.append(workflowId, { event: "step_complete", step, details });
  },

  async logModelResult(
    workflowId: string,
    step: number,
    modelKey: string,
    score?: number,
    maxScore?: number,
  ): Promise<void> {
    await this.append(workflowId, {
      event: "model_result",
      step,
      modelKey,
      score,
      maxScore,
    });
  },

  async logApproval(
    workflowId: string,
    step: number,
    userId?: string,
  ): Promise<void> {
    await this.append(workflowId, { event: "approval", step, userId });
  },

  async logPublish(workflowId: string, details: string): Promise<void> {
    await this.append(workflowId, { event: "publish", details });
  },
};
