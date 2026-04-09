import { SQL } from "bun";

let cached: SQL | null = null;

/**
 * Lazy Postgres connection used by the brand-config reader.
 * Throws on first use if DATABASE_URL is missing.
 */
export function getDb(): SQL {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set — backend requires Postgres for brand config",
    );
  }
  cached = new SQL(url);
  return cached;
}
