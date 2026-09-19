const NAME_MAX_LENGTH = 40;
const MESSAGE_MAX_LENGTH = 200;

// Small static wordlist. Not exhaustive — a first line of defense, not a
// full moderation system.
const BANNED_WORDS = [
  "viagra",
  "cialis",
  "porn",
  "xxx",
  "casino",
  "bitcoin doubler",
  "crypto giveaway",
  "forex signals",
  "nudes",
  "escort service",
  "onlyfans",
  "loan approved",
  "click here to claim",
  "work from home scam",
  "nigerian prince",
  "wire transfer fee",
];

const MAX_LINKS = 2;
const URL_PATTERN = /https?:\/\/|www\./gi;

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  name: string | null;
  message: string;
}

function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, "");
}

function collapseWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

function containsBannedContent(text: string): boolean {
  const lower = text.toLowerCase();
  return BANNED_WORDS.some((word) => lower.includes(word));
}

function hasTooManyLinks(text: string): boolean {
  const matches = text.match(URL_PATTERN);
  return (matches?.length ?? 0) > MAX_LINKS;
}

/**
 * Sanitizes and validates a submitted guestbook entry. Pure function: no I/O,
 * so it's fully unit-testable without a database or request object.
 */
export function validateEntry(rawName: unknown, rawMessage: unknown): ValidationResult {
  const name = typeof rawName === "string" ? collapseWhitespace(stripHtml(rawName)) : "";
  const message = typeof rawMessage === "string" ? collapseWhitespace(stripHtml(rawMessage)) : "";

  if (!message) {
    return { valid: false, reason: "Message is required.", name: null, message: "" };
  }
  if (message.length > MESSAGE_MAX_LENGTH) {
    return {
      valid: false,
      reason: `Message must be ${MESSAGE_MAX_LENGTH} characters or fewer.`,
      name: null,
      message,
    };
  }
  if (name.length > NAME_MAX_LENGTH) {
    return {
      valid: false,
      reason: `Name must be ${NAME_MAX_LENGTH} characters or fewer.`,
      name,
      message,
    };
  }
  if (containsBannedContent(message) || containsBannedContent(name)) {
    return { valid: false, reason: "Message rejected by spam filter.", name, message };
  }
  if (hasTooManyLinks(message)) {
    return { valid: false, reason: "Message contains too many links.", name, message };
  }

  return { valid: true, name: name || null, message };
}
