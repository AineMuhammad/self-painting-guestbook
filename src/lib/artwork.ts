import { mulberry32 } from "./prng";

/**
 * "Woven Threads" — the shared canvas's aesthetic.
 *
 * Every contribution is one tapered, flowing ribbon drawn left-to-right
 * across a fixed dark canvas. Design choices, and why:
 *
 * - Dark ground + a small palette of saturated jewel tones at partial
 *   opacity: overlapping translucent color on a DARK background stays
 *   vivid (it brightens where threads cross), whereas the same technique on
 *   a light/paper background turns muddy brown as entries pile up. This is
 *   what keeps the piece beautiful at 10 entries *and* at 10,000.
 * - Ribbons are placed using a golden-ratio low-discrepancy sequence over
 *   each entry's chronological index, not raw randomness. That spreads
 *   marks evenly across the full canvas height as the guestbook grows,
 *   instead of letting independent random draws clump. A small per-entry
 *   jitter (from the entry's own seed) keeps the result organic rather than
 *   mechanically striped.
 * - Opacity and ribbon thickness both shrink logarithmically as the total
 *   entry count grows. A handful of entries reads as bold brushstrokes; at
 *   thousands of entries the same code produces a fine, dense weave instead
 *   of a solid block of color.
 * - A fixed 1600x900 canvas regardless of entry count: more contributions
 *   make the weave denser, they never change the piece's proportions.
 *
 * Every value below is derived only from (a) the entry's own `seed`,
 * (b) the entry's position in the chronological list, and (c) the total
 * entry count — never from randomness, dates, or anything else that could
 * change between renders. Same entries in, same SVG string out, always.
 */

export interface ArtworkEntry {
  seed: number;
  name?: string | null;
  message: string;
}

export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 900;
const BACKGROUND = "#12121b";
const GOLDEN_RATIO_CONJUGATE = 0.6180339887498949;
const EDGE_SAMPLES = 28;

const PALETTE = [
  "#E4572E", // terracotta ember
  "#F3A712", // amber gold
  "#17BEBB", // teal glow
  "#7A6FF0", // violet
  "#EF6F6C", // coral rose
  "#2DC08E", // jade
] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Softens toward 0.14 as the collective canvas fills up. */
function opacityScale(totalEntries: number): number {
  return clamp(0.6 - 0.05 * Math.log2(totalEntries + 1), 0.14, 0.6);
}

/** Thins ribbons as the collective canvas fills up. */
function widthScale(totalEntries: number): number {
  return clamp(1.4 - 0.12 * Math.log2(totalEntries + 1), 0.35, 1.4);
}

interface Point {
  x: number;
  y: number;
}

function bezierPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const c = 3 * mt * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function bezierTangent(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const mt = 1 - t;
  const a = 3 * mt * mt;
  const b = 6 * mt * t;
  const c = 3 * t * t;
  return {
    x: a * (p1.x - p0.x) + b * (p2.x - p1.x) + c * (p3.x - p2.x),
    y: a * (p1.y - p0.y) + b * (p2.y - p1.y) + c * (p3.y - p2.y),
  };
}

function renderRibbon(
  entry: ArtworkEntry,
  index: number,
  totalEntries: number,
  oScale: number,
  wScale: number,
): string {
  const rnd = mulberry32(entry.seed);

  const lane = (index * GOLDEN_RATIO_CONJUGATE) % 1;
  const margin = 70;
  let baselineY = margin + lane * (CANVAS_HEIGHT - 2 * margin);
  baselineY += (rnd() - 0.5) * CANVAS_HEIGHT * 0.06;
  baselineY = clamp(baselineY, 25, CANVAS_HEIGHT - 25);

  const amplitude = 40 + rnd() * 90;
  const phase = rnd() * Math.PI * 2;
  const direction = rnd() < 0.5 ? 1 : -1;

  const startX = -40 + rnd() * 80;
  const endX = CANVAS_WIDTH + 40 - rnd() * 80;
  const span = endX - startX;

  const p0: Point = { x: startX, y: baselineY };
  const p1: Point = {
    x: startX + span * (0.28 + rnd() * 0.12),
    y: baselineY + direction * amplitude * Math.sin(phase),
  };
  const p2: Point = {
    x: startX + span * (0.62 + rnd() * 0.12),
    y: baselineY + direction * amplitude * Math.sin(phase + Math.PI * 0.7),
  };
  const p3: Point = {
    x: endX,
    y: baselineY + (rnd() - 0.5) * amplitude * 0.6,
  };

  const maxHalfWidth = (8 + rnd() * 22) * wScale;
  const color = PALETTE[Math.floor(rnd() * PALETTE.length)];
  const opacity = clamp((0.35 + rnd() * 0.25) * oScale, 0.08, 0.75);

  const top: Point[] = [];
  const bottom: Point[] = [];
  for (let i = 0; i <= EDGE_SAMPLES; i++) {
    const t = i / EDGE_SAMPLES;
    const center = bezierPoint(p0, p1, p2, p3, t);
    const tangent = bezierTangent(p0, p1, p2, p3, t);
    const len = Math.hypot(tangent.x, tangent.y) || 1;
    const nx = -tangent.y / len;
    const ny = tangent.x / len;
    const halfWidth = maxHalfWidth * Math.sin(Math.PI * t);
    top.push({ x: center.x + nx * halfWidth, y: center.y + ny * halfWidth });
    bottom.push({ x: center.x - nx * halfWidth, y: center.y - ny * halfWidth });
  }

  const pathPoints = [...top, ...bottom.reverse()]
    .map((pt) => `${round(pt.x)},${round(pt.y)}`)
    .join(" L ");
  const path = `M ${pathPoints} Z`;

  const sheenOffset = maxHalfWidth * 0.25;
  const sheenPoints: Point[] = [];
  for (let i = 0; i <= EDGE_SAMPLES; i++) {
    const t = i / EDGE_SAMPLES;
    const center = bezierPoint(p0, p1, p2, p3, t);
    const tangent = bezierTangent(p0, p1, p2, p3, t);
    const len = Math.hypot(tangent.x, tangent.y) || 1;
    const nx = -tangent.y / len;
    const ny = tangent.x / len;
    sheenPoints.push({ x: center.x + nx * sheenOffset, y: center.y + ny * sheenOffset });
  }
  const sheenPath = `M ${sheenPoints.map((pt) => `${round(pt.x)},${round(pt.y)}`).join(" L ")}`;

  const who = entry.name?.trim() ? escapeXml(entry.name.trim().slice(0, 40)) : "Someone";
  const message = escapeXml(entry.message.trim().slice(0, 200));
  const title = `${who} left a mark: "${message}"`;

  return [
    `<g>`,
    `<title>${title}</title>`,
    `<path d="${path}" fill="${color}" fill-opacity="${round(opacity)}" />`,
    `<path d="${sheenPath}" fill="none" stroke="#ffffff" stroke-opacity="${round(
      opacity * 0.18,
    )}" stroke-width="${round(maxHalfWidth * 0.25)}" stroke-linecap="round" />`,
    `</g>`,
  ].join("");
}

/**
 * Pure, deterministic: the same `entries` array (in the same chronological
 * order) always produces byte-identical SVG output.
 */
export function renderArtwork(entries: ArtworkEntry[]): string {
  const total = entries.length;
  const oScale = opacityScale(total);
  const wScale = widthScale(total);

  const ribbons = entries
    .map((entry, index) => renderRibbon(entry, index, total, oScale, wScale))
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}" ` +
    `width="100%" height="100%" role="img" aria-label="A collaborative generative artwork made of ${total} woven threads, one per guestbook visitor.">` +
    `<rect x="0" y="0" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" fill="${BACKGROUND}" />` +
    ribbons +
    `</svg>`
  );
}
