import { describe, expect, it } from "vitest";
import { renderArtwork, type ArtworkEntry } from "../artwork";
import { deriveSeed } from "../seed";

function makeEntries(count: number): ArtworkEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    seed: deriveSeed(`entry-${i}`),
    name: i % 2 === 0 ? `Visitor ${i}` : null,
    message: `Hello from visitor number ${i}!`,
  }));
}

describe("renderArtwork", () => {
  it("is deterministic: identical input produces byte-identical output", () => {
    const entries = makeEntries(25);
    const first = renderArtwork(entries);
    const second = renderArtwork(entries);
    expect(first).toBe(second);
  });

  it("is deterministic across separate calls with freshly-built equal input", () => {
    const a = renderArtwork(makeEntries(10));
    const b = renderArtwork(makeEntries(10));
    expect(a).toBe(b);
  });

  it("produces valid, well-formed SVG", () => {
    const svg = renderArtwork(makeEntries(5));
    expect(svg).toMatch(/^<svg[\s\S]*<\/svg>$/);
    expect(svg).toContain("viewBox");
  });

  it("changes output when an entry's seed changes", () => {
    const entries = makeEntries(5);
    const mutated = [...entries];
    mutated[2] = { ...mutated[2], seed: mutated[2].seed + 1 };
    expect(renderArtwork(entries)).not.toBe(renderArtwork(mutated));
  });

  it("changes output as more entries are added", () => {
    const withFive = renderArtwork(makeEntries(5));
    const withSix = renderArtwork(makeEntries(6));
    expect(withFive).not.toBe(withSix);
  });

  it("renders correctly with zero entries", () => {
    const svg = renderArtwork([]);
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });

  it("scales at a large number of entries without throwing and stays deterministic", () => {
    const entries = makeEntries(2000);
    const first = renderArtwork(entries);
    const second = renderArtwork(entries);
    expect(first).toBe(second);
    expect(first.length).toBeGreaterThan(0);
  });

  it("escapes untrusted text embedded in <title> tooltips", () => {
    const entries: ArtworkEntry[] = [
      { seed: deriveSeed("x"), name: "<script>alert(1)</script>", message: "hi & bye" },
    ];
    const svg = renderArtwork(entries);
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("hi &amp; bye");
  });
});

describe("deriveSeed", () => {
  it("is deterministic for the same id", () => {
    expect(deriveSeed("abc-123")).toBe(deriveSeed("abc-123"));
  });

  it("differs across different ids (no obvious collisions for close inputs)", () => {
    expect(deriveSeed("abc-123")).not.toBe(deriveSeed("abc-124"));
  });

  it("always returns an unsigned 32-bit integer", () => {
    const seed = deriveSeed("some-uuid-like-value");
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });
});
