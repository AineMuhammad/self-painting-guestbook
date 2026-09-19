import { randomUUID } from "node:crypto";
import { and, gt, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { entries } from "@/db/schema";
import { regenerateArtworkCache } from "@/lib/artworkCache";
import {
  RATE_LIMIT_WINDOW_MS,
  getClientIp,
  hashIp,
  isRateLimited,
} from "@/lib/rateLimit";
import { validateEntry } from "@/lib/spamFilter";
import { deriveSeed } from "@/lib/seed";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { name: rawName, message: rawMessage } = (body ?? {}) as {
    name?: unknown;
    message?: unknown;
  };

  const validation = validateEntry(rawName, rawMessage);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.reason }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  const salt = process.env.RATE_LIMIT_SALT ?? "self-painting-guestbook";
  const ipHash = hashIp(ip, salt);

  const db = getDb();
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
  const recentSubmissions = await db
    .select({ createdAt: entries.createdAt })
    .from(entries)
    .where(and(eq(entries.ipHash, ipHash), gt(entries.createdAt, windowStart)));

  if (
    isRateLimited(recentSubmissions.map((row) => row.createdAt))
  ) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again later." },
      { status: 429 },
    );
  }

  const id = randomUUID();
  const seed = deriveSeed(id);

  await db.insert(entries).values({
    id,
    name: validation.name,
    message: validation.message,
    ipHash,
    seed,
  });

  const snapshot = await regenerateArtworkCache();

  return NextResponse.json(
    { id, contributorCount: snapshot.contributorCount },
    { status: 201 },
  );
}
