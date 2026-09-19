import { createHash } from "node:crypto";

export const RATE_LIMIT_MAX_SUBMISSIONS = 3;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

/**
 * Pure decision function, independent of the database: given the timestamps
 * of an IP's prior submissions, is a new submission at `now` allowed?
 * Kept separate from the DB query so it's unit-testable without Postgres.
 */
export function isRateLimited(
  priorSubmissionTimestamps: Date[],
  now: Date = new Date(),
  max: number = RATE_LIMIT_MAX_SUBMISSIONS,
  windowMs: number = RATE_LIMIT_WINDOW_MS,
): boolean {
  const windowStart = now.getTime() - windowMs;
  const recentCount = priorSubmissionTimestamps.filter(
    (ts) => ts.getTime() > windowStart,
  ).length;
  return recentCount >= max;
}

/**
 * Hashes a client IP with a server-side salt so raw IPs are never stored.
 */
export function hashIp(ip: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

/**
 * Best-effort client IP extraction from standard proxy headers
 * (Vercel sets `x-forwarded-for`).
 */
export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return headers.get("x-real-ip") ?? "unknown";
}
