import { SQL } from "bun";

import { env } from "../env";

export const sql = env.DATABASE_URL ? new SQL(env.DATABASE_URL) : null;
