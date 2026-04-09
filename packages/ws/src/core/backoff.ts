/**
 * Configuration for exponential backoff.
 */
export interface BackoffConfig {
  /** Base delay in milliseconds (default: 1000) */
  baseMs?: number;
  /** Maximum delay in milliseconds (default: 30000) */
  maxMs?: number;
  /** Jitter factor 0-1 to randomize delays (default: 0.1) */
  jitter?: number;
}

const DEFAULT_CONFIG: Required<BackoffConfig> = {
  baseMs: 1000,
  maxMs: 30000,
  jitter: 0.1,
};

/**
 * Calculate the next backoff delay using exponential backoff with jitter.
 *
 * @param attempt - The current attempt number (0-indexed)
 * @param config - Optional configuration overrides
 * @returns Delay in milliseconds
 */
export function calculateBackoff(
  attempt: number,
  config?: BackoffConfig,
): number {
  const { baseMs, maxMs, jitter } = { ...DEFAULT_CONFIG, ...config };

  // Exponential: base * 2^attempt
  const exponentialDelay = baseMs * Math.pow(2, attempt);

  // Cap at max
  const cappedDelay = Math.min(exponentialDelay, maxMs);

  // Add jitter: ±jitter% randomization
  const jitterRange = cappedDelay * jitter;
  const jitterOffset = (Math.random() - 0.5) * 2 * jitterRange;

  return Math.round(cappedDelay + jitterOffset);
}

/**
 * Create a backoff sequence generator.
 * Useful for iterating through reconnection attempts.
 */
export function* createBackoffSequence(
  config?: BackoffConfig,
): Generator<number, never, unknown> {
  let attempt = 0;
  while (true) {
    yield calculateBackoff(attempt, config);
    attempt++;
  }
}
