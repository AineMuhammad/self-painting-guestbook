import { describe, expect, it } from "vitest";
import { getClientIp, hashIp, isRateLimited } from "../rateLimit";

const HOUR = 60 * 60 * 1000;

describe("isRateLimited", () => {
  it("allows submissions when under the limit", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const timestamps = [
      new Date(now.getTime() - 10 * 60 * 1000),
      new Date(now.getTime() - 20 * 60 * 1000),
    ];
    expect(isRateLimited(timestamps, now)).toBe(false);
  });

  it("blocks the 4th submission within the window (default limit 3)", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const timestamps = [
      new Date(now.getTime() - 5 * 60 * 1000),
      new Date(now.getTime() - 10 * 60 * 1000),
      new Date(now.getTime() - 15 * 60 * 1000),
    ];
    expect(isRateLimited(timestamps, now)).toBe(true);
  });

  it("ignores submissions outside the time window", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const timestamps = [
      new Date(now.getTime() - 2 * HOUR),
      new Date(now.getTime() - 3 * HOUR),
      new Date(now.getTime() - 4 * HOUR),
    ];
    expect(isRateLimited(timestamps, now)).toBe(false);
  });

  it("respects a custom max and window", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const timestamps = [new Date(now.getTime() - 1000)];
    expect(isRateLimited(timestamps, now, 1, HOUR)).toBe(true);
    expect(isRateLimited(timestamps, now, 2, HOUR)).toBe(false);
  });

  it("treats an empty history as not rate limited", () => {
    expect(isRateLimited([], new Date())).toBe(false);
  });
});

describe("hashIp", () => {
  it("is deterministic for the same ip and salt", () => {
    expect(hashIp("1.2.3.4", "salt")).toBe(hashIp("1.2.3.4", "salt"));
  });

  it("never returns the raw ip", () => {
    const hash = hashIp("1.2.3.4", "salt");
    expect(hash).not.toContain("1.2.3.4");
  });

  it("differs across salts (so hashes aren't portable across deployments)", () => {
    expect(hashIp("1.2.3.4", "salt-a")).not.toBe(hashIp("1.2.3.4", "salt-b"));
  });

  it("produces a hex sha256 digest", () => {
    expect(hashIp("1.2.3.4", "salt")).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("getClientIp", () => {
  it("prefers the first entry of x-forwarded-for", () => {
    const headers = new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" });
    expect(getClientIp(headers)).toBe("1.1.1.1");
  });

  it("falls back to x-real-ip", () => {
    const headers = new Headers({ "x-real-ip": "3.3.3.3" });
    expect(getClientIp(headers)).toBe("3.3.3.3");
  });

  it("falls back to 'unknown' when no IP headers are present", () => {
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
