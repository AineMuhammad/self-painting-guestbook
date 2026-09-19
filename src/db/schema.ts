import {
  bigint,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const entries = pgTable("entries", {
  id: uuid("id").primaryKey(),
  name: varchar("name", { length: 40 }),
  message: varchar("message", { length: 200 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  ipHash: varchar("ip_hash", { length: 64 }).notNull(),
  // Deterministically derived from `id` — see src/lib/seed.ts.
  // Stored (not recomputed) so the visual contribution of an entry is fixed
  // forever, independent of any future change to the hashing algorithm.
  seed: bigint("seed", { mode: "number" }).notNull(),
});

export type Entry = typeof entries.$inferSelect;
export type NewEntry = typeof entries.$inferInsert;

// Single-row table holding the last rendered artwork so GET requests never
// pay the SVG-generation cost — it's only regenerated on write.
export const artworkCache = pgTable("artwork_cache", {
  id: smallint("id").primaryKey(),
  svg: text("svg").notNull(),
  contributorCount: integer("contributor_count").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
