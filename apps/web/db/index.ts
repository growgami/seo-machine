import { SQL } from "bun";
import { drizzle, type BunSQLDatabase } from "drizzle-orm/bun-sql";

import { env } from "@/lib/env";

import * as schema from "./schema";

/**
 * Lazy Postgres client + Drizzle instance. The connection is only
 * established on first query, so Next.js production builds (which import
 * server modules but don't execute queries) won't crash when DATABASE_URL
 * is empty or Postgres isn't reachable.
 */
let _db: BunSQLDatabase<typeof schema> | null = null;

export function getDb(): BunSQLDatabase<typeof schema> {
  if (!_db) {
    const url = env.DATABASE_URL;
    if (!url) {
      throw new Error(
        "DATABASE_URL is not set — web app requires Postgres for brand config and article data",
      );
    }
    const client = new SQL(url);
    _db = drizzle({ client, schema });
  }
  return _db;
}

/**
 * Default export for backwards compat. Uses a Proxy so property access
 * (db.select, db.insert, db.query, etc.) triggers lazy init without
 * requiring every callsite to switch to getDb().
 */
export const db = new Proxy({} as BunSQLDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});
