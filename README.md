# Collective Canvas Guestbook

A guestbook where every visitor's message adds a thread to one shared,
continuously evolving generative artwork — instead of a list of comments,
you get one collaborative piece of art that everyone sees, rendered fresh
from the database on every request.

## Stack

- **Next.js 16** (App Router) on **Vercel**
- **Neon Postgres** (via the Vercel Marketplace) — chosen over the retired
  `@vercel/postgres` package, which no longer exists as a first-party product
- **Drizzle ORM** with the `@neondatabase/serverless` HTTP driver
- Server-rendered SVG — **no client-side canvas state**. The artwork is
  generated from the database every time, so it's genuinely shared across
  every visitor, not per-browser.
- **Vitest** for unit tests

## Repo structure

```
src/
  app/
    page.tsx                 Homepage — Server Component, inlines the SVG directly
    layout.tsx
    api/
      entries/route.ts       POST — validate, rate-limit, insert, regenerate cache
      artwork/route.ts       GET  — serve the cached SVG as image/svg+xml
  components/
    GuestbookForm.tsx        Client Component — the submission form
  db/
    schema.ts                Drizzle schema: `entries`, `artwork_cache`
    index.ts                 Lazy DB client (safe at build time, no DATABASE_URL yet)
  lib/
    artwork.ts                The rendering algorithm (pure, deterministic)
    artworkCache.ts           Regenerate-on-write / read-on-get cache logic
    seed.ts                   Deterministic id -> seed derivation (FNV-1a)
    prng.ts                   Deterministic PRNG (mulberry32)
    spamFilter.ts              HTML stripping, keyword filter, link limit
    rateLimit.ts               Rate-limit decision logic + IP hashing
    __tests__/                 Vitest unit tests
drizzle.config.ts             drizzle-kit config (uses the direct/unpooled URL)
```

## The rendering algorithm — design decisions

The aesthetic is **"Woven Threads"**: every contribution is one tapered,
flowing ribbon (a cubic Bézier with a sinusoidal-width taper) drawn
left-to-right across a fixed 1600×900 canvas. A few decisions made this
hold up from 1 entry to 10,000:

1. **Dark ground.** Translucent colored shapes stacked on a *light*
   background muddy toward brown as they pile up — this is the classic
   failure mode of "layer a bunch of semi-transparent shapes" generative
   art. On a *dark* background, the same overlaps read as glowing,
   brightening intersections instead. This single choice is what lets the
   piece stay beautiful instead of turning into sludge at high entry counts.
   Verified by rendering synthetic previews at 10 / 100 / 2,000 entries
   during development — the 2,000-entry version still reads as a coherent
   iridescent weave, not noise.

2. **Golden-ratio placement, not raw randomness.** Each ribbon's vertical
   lane is `(chronological_index * 0.6180339887...) mod 1` — a
   low-discrepancy sequence — rather than an independent random draw per
   entry. Random placement clumps as more points are added; the golden-ratio
   sequence spreads new entries evenly across whatever gaps remain, so the
   canvas fills in evenly at any entry count. A small amount of
   seed-derived jitter is layered on top so the result still looks organic
   rather than mechanically striped.

3. **Opacity and thickness shrink logarithmically with entry count.**
   At a handful of entries, ribbons are bold, saturated brushstrokes. As the
   count grows, both properties scale down along a `log2`-based curve
   (with a floor, so nothing ever goes fully invisible), so a guestbook with
   thousands of visitors becomes a fine, dense weave rather than a solid
   block of color competing for the same pixels.

4. **A fixed 6-color jewel-tone palette**, reused across every entry. A
   constrained palette is what makes thousands of independently-generated
   shapes still read as *one* piece rather than confetti.

5. **Fixed canvas, consistent flow direction.** The canvas is always
   1600×900 and every ribbon flows generally left-to-right. More
   contributions make the weave denser — they never change the piece's
   proportions or composition style.

### Determinism

Every value in a ribbon (lane jitter, curve amplitude/phase, color, width,
opacity) is derived from three things only: the entry's own `seed`, its
index in chronological order, and the total entry count. There is no
`Math.random()`, no timestamp, nothing environment-dependent. `renderArtwork(entries)`
called twice with the same array produces **byte-identical** SVG output —
this is enforced by unit tests (`src/lib/__tests__/artwork.test.ts`).

`seed` is derived from an entry's `id` with a small FNV-1a hash
(`src/lib/seed.ts`) at insert time and **stored on the row**, rather than
recomputed on every render. That means an entry's visual contribution is
permanently fixed the moment it's created, even if the hashing algorithm
implementation were ever revisited later.

### Caching strategy

SVG generation is O(n) in the number of entries — cheap for hundreds of
rows, but there's no reason to pay it on every page view. A single-row
`artwork_cache` table holds the last rendered SVG:

- **On write** (`POST /api/entries`): after inserting the new row, the full
  SVG is regenerated from every entry and upserted into `artwork_cache`.
- **On read** (`GET /api/artwork`, and the homepage): the cached row is read
  directly — no regeneration. The cache lives in Postgres rather than
  in-memory because Vercel Functions are not guaranteed to reuse the same
  instance across requests; a DB-backed cache is consistent no matter which
  instance serves a given request.

The homepage inlines the cached SVG server-side (`dangerouslySetInnerHTML`,
fed only by our own deterministic renderer — never raw user input), so the
artwork is visible with zero client-side JavaScript. `GET /api/artwork` also
exposes the same SVG directly (`Content-Type: image/svg+xml`) with a short
`Cache-Control` for CDN-level caching.

## Data model

**`entries`**

| column      | type                     | notes                                    |
|-------------|--------------------------|-------------------------------------------|
| `id`        | uuid, PK                 | generated server-side (`crypto.randomUUID`) |
| `name`      | varchar(40), nullable    | optional                                  |
| `message`   | varchar(200), not null   | HTML-stripped, spam-checked               |
| `created_at`| timestamptz, not null    | default `now()`                           |
| `ip_hash`   | varchar(64), not null    | SHA-256 of `salt:ip` — raw IP never stored |
| `seed`      | bigint, not null         | derived from `id`, fixes the visual forever |

**`artwork_cache`** — single row (`id = 1`): `svg`, `contributor_count`, `updated_at`.

## Submission pipeline (`POST /api/entries`)

1. Parse JSON body.
2. `validateEntry()` — strips HTML tags, enforces the 40/200 character
   limits, rejects entries matching a static banned-keyword list, rejects
   messages with more than 2 links.
3. Hash the client IP (`x-forwarded-for`) with a server-side salt
   (`RATE_LIMIT_SALT` env var).
4. Count that IP's submissions in the last hour; reject with `429` at 3.
5. Insert the row (with a freshly derived `seed`).
6. Regenerate and persist the artwork cache.

## Local development

```bash
npm install
npm run dev
```

The project is already linked to Vercel with a provisioned Neon database
(`vercel link`, then `vercel integration add neon`). `.env.local` holds the
Neon connection strings and is git-ignored.

To push schema changes to the database:

```bash
npm run db:push
```

To inspect the database with Drizzle Studio:

```bash
npm run db:studio
```

## Testing

```bash
npm test
```

Covers:
- `artwork.test.ts` — determinism (identical input → byte-identical SVG),
  well-formed SVG output, sensitivity to seed/entry-count changes, escaping
  of untrusted text embedded in `<title>` tooltips, and that it doesn't
  choke at 2,000 entries.
- `spamFilter.test.ts` — HTML stripping, length limits, banned-keyword
  matching, link-count limits, whitespace collapsing.
- `rateLimit.test.ts` — the rate-limit decision function (pure, no DB), IP
  hashing (deterministic, never contains the raw IP, salt-dependent), and
  client IP extraction from proxy headers.

The rate limiter and spam filter are implemented as small pure functions
specifically so they're unit-testable without a live database or HTTP
server; the route handlers are thin wrappers around them.

## Deployment

The project is linked to Vercel (`ain-e-muhammad-s-projects/self-painting-guestbook`)
with Neon Postgres provisioned through the Vercel Marketplace — environment
variables are managed by Vercel, not manually. Connect the GitHub repo in
the Vercel dashboard (or `vercel git connect`) to get automatic deployments
on every push to `main`, with preview deployments for other branches/PRs.

Environment variables (auto-provisioned by the Neon integration, present in
every environment once connected):

- `DATABASE_URL` — pooled, used by the app
- `DATABASE_URL_UNPOOLED` — direct, used for schema migrations
- `RATE_LIMIT_SALT` — set this yourself (`vercel env add RATE_LIMIT_SALT`) so
  IP hashes aren't reproducible from the (open-source) salt default

## License

Commercial license — see [LICENSE.md](LICENSE.md). Not for redistribution or resale as source code.
