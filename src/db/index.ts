import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Lazy singleton: `neon()` throws if DATABASE_URL is unset, and Next.js
// evaluates top-level module code at build time (before Marketplace env vars
// exist on first deploy). Deferring the call keeps `next build` safe.
let _db: ReturnType<typeof createDb> | null = null;

function createDb() {
  const sql = neon(process.env.DATABASE_URL!);
  return drizzle(sql, { schema });
}

export function getDb() {
  if (!_db) _db = createDb();
  return _db;
}
