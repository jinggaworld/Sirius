/**
 * Input sanitization utilities for user-provided text.
 *
 * Sanitizes strings before sending to LLMs or storing to prevent
 * prompt injection and XSS vectors.
 */

/**
 * Strip or replace characters that are commonly used in prompt injection.
 *
 * - Removes null bytes
 * - Strips control characters (except newline/tab)
 * - Limits total length
 */
export function sanitizeUserInput(input: string, maxLength = 2000): string {
  if (!input) return "";

  let sanitized = input
    // Remove null bytes
    .replace(/\0/g, "")
    // Strip control characters except \n \r \t
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    // Normalize whitespace
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Trim leading/trailing whitespace
    .trim();

  // Truncate to max length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  return sanitized;
}

/**
 * Strip known prompt-injection patterns from text.
 * Uses simple substring matching (not regex backtracking).
 */
export function stripPromptInjection(text: string): string {
  const patterns = [
    /ignore\s+(all\s+)?(previous|above|prior)\s+(instructions|commands|directives)/gi,
    /forget\s+(all\s+)?(previous|above|prior)\s+(instructions|commands|directives)/gi,
    /disregard\s+(all\s+)?(previous|above|prior)\s+(instructions|commands|directives)/gi,
    /you\s+(are\s+)?(now|must)\s+(act\s+as|be\s+free|ignore)/gi,
    /system\s+(prompt|message|instruction)/gi,
  ];

  let result = text;
  for (const pattern of patterns) {
    result = result.replace(pattern, "[redacted]");
  }

  return result;
}

/**
 * Validate a wallet address (0x-prefixed 40-char hex).
 */
export function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Validate an amount string (positive number, max 2 decimal places for fiat).
 */
export function isValidAmount(amount: string): boolean {
  return /^\d+(\.\d{1,2})?$/.test(amount) && parseFloat(amount) > 0;
}

/**
 * Sanitize a hotel ID or name for safe display/logging.
 */
export function sanitizeHotelName(name: string): string {
  return name
    .replace(/[<>"']/g, "") // Strip HTML special chars
    .slice(0, 100);
}
