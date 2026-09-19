import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { artworkCache, entries } from "@/db/schema";
import { renderArtwork } from "./artwork";

const CACHE_ROW_ID = 1;

export interface ArtworkSnapshot {
  svg: string;
  contributorCount: number;
}

/**
 * Regenerates the SVG from every entry and upserts it into the single-row
 * cache table. Called once, right after a successful insert — never on read.
 */
export async function regenerateArtworkCache(): Promise<ArtworkSnapshot> {
  const db = getDb();
  const rows = await db
    .select({
      seed: entries.seed,
      name: entries.name,
      message: entries.message,
    })
    .from(entries)
    .orderBy(asc(entries.createdAt), asc(entries.id));

  const svg = renderArtwork(rows);
  const contributorCount = rows.length;

  await db
    .insert(artworkCache)
    .values({ id: CACHE_ROW_ID, svg, contributorCount })
    .onConflictDoUpdate({
      target: artworkCache.id,
      set: { svg, contributorCount, updatedAt: sql`now()` },
    });

  return { svg, contributorCount };
}

/**
 * Reads the cached artwork. Falls back to a fresh render only when the
 * cache row doesn't exist yet (e.g. brand-new database) — this is the only
 * case where a GET pays the rendering cost.
 */
export async function getArtworkSnapshot(): Promise<ArtworkSnapshot> {
  const db = getDb();
  const [cached] = await db
    .select({ svg: artworkCache.svg, contributorCount: artworkCache.contributorCount })
    .from(artworkCache)
    .where(eq(artworkCache.id, CACHE_ROW_ID))
    .limit(1);

  if (cached) return cached;
  return regenerateArtworkCache();
}
