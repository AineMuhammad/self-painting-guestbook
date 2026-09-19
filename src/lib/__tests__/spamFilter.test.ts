import { describe, expect, it } from "vitest";
import { validateEntry } from "../spamFilter";

describe("validateEntry", () => {
  it("accepts a normal message with a name", () => {
    const result = validateEntry("Ada", "Great project!");
    expect(result.valid).toBe(true);
    expect(result.name).toBe("Ada");
    expect(result.message).toBe("Great project!");
  });

  it("accepts a message with no name", () => {
    const result = validateEntry(undefined, "Hello world");
    expect(result.valid).toBe(true);
    expect(result.name).toBeNull();
  });

  it("rejects an empty message", () => {
    expect(validateEntry("Ada", "").valid).toBe(false);
    expect(validateEntry("Ada", "   ").valid).toBe(false);
  });

  it("rejects a message over 200 characters", () => {
    const result = validateEntry("Ada", "a".repeat(201));
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/200/);
  });

  it("accepts a message at exactly the 200 character limit", () => {
    expect(validateEntry("Ada", "a".repeat(200)).valid).toBe(true);
  });

  it("rejects a name over 40 characters", () => {
    const result = validateEntry("a".repeat(41), "hi");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/40/);
  });

  it("strips HTML tags from the message, leaving inert text behind", () => {
    const result = validateEntry("Ada", "<b>Hello</b> <script>alert(1)</script>");
    expect(result.valid).toBe(true);
    expect(result.message).toBe("Hello alert(1)");
    expect(result.message).not.toContain("<");
    expect(result.message).not.toContain(">");
  });

  it("strips HTML tags from the name", () => {
    const result = validateEntry("<b>Ada</b>", "hi there");
    expect(result.valid).toBe(true);
    expect(result.name).toBe("Ada");
  });

  it("rejects messages containing banned keywords", () => {
    const result = validateEntry("Ada", "Buy cheap viagra now!!!");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/spam/i);
  });

  it("is case-insensitive when matching banned keywords", () => {
    expect(validateEntry("Ada", "VIAGRA for sale").valid).toBe(false);
  });

  it("rejects messages with more than 2 links", () => {
    const result = validateEntry(
      "Ada",
      "check http://a.com and http://b.com and http://c.com",
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/link/i);
  });

  it("allows a message with up to 2 links", () => {
    const result = validateEntry("Ada", "see http://a.com and www.b.com");
    expect(result.valid).toBe(true);
  });

  it("collapses excessive whitespace", () => {
    const result = validateEntry("Ada", "hello    there\n\n friend");
    expect(result.valid).toBe(true);
    expect(result.message).toBe("hello there friend");
  });
});
