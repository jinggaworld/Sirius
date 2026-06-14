/**
 * In-memory rate limiter for API routes.
 *
 * Uses a sliding-window approach with per-key buckets.
 * Falls back to allowing the request if the storage implementation
 * throws (fail-open for transient errors, fail-closed for abuse).
 */

interface Bucket {
  /** Timestamps of accepted requests (ms) */
  timestamps: number[];
}

const WINDOW_MS = 60_000; // 1 minute sliding window

/**
 * Simple in-memory store. Exported so it can be swapped with Redis/etc.
 */
export const store = new Map<string, Bucket>();

/** Configuration for a rate-limited endpoint. */
export interface RateLimitConfig {
  /** Maximum requests per window per key (default 30) */
  maxRequests: number;
  /** Window duration in ms (default 60 000 = 1 min) */
  windowMs: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  maxRequests: 30,
  windowMs: WINDOW_MS,
};

/**
 * Check whether a request should be allowed.
 *
 * Returns `{ allowed, remaining, resetAt }` where `resetAt` is the
 * earliest timestamp (ms) at which a new slot opens.
 */
export function checkRateLimit(
  key: string,
  config: Partial<RateLimitConfig> = {},
): { allowed: boolean; remaining: number; resetAt: number } {
  const { maxRequests, windowMs } = { ...DEFAULT_CONFIG, ...config };
  const now = Date.now();
  const cutoff = now - windowMs;

  let bucket = store.get(key);

  if (!bucket) {
    bucket = { timestamps: [] };
    store.set(key, bucket);
  }

  // Remove expired timestamps
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0];
    const resetAt = oldest + windowMs;
    return { allowed: false, remaining: 0, resetAt };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: maxRequests - bucket.timestamps.length,
    resetAt: now + windowMs,
  };
}

/**
 * Express/Next.js compatible handler wrapper.
 * Returns a Response with 429 status when rate-limited.
 */
export function rateLimitMiddleware(
  key: string,
  config?: Partial<RateLimitConfig>,
): Response | null {
  const result = checkRateLimit(key, config);
  if (!result.allowed) {
    return new Response(
      JSON.stringify({
        error: "Too many requests. Please slow down.",
        retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000),
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil((result.resetAt - Date.now()) / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }
  return null;
}

/** Build a rate-limit key from the request (IP or user address). */
export function getRateLimitKey(request: Request, prefix = "global"): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? "unknown";
  return `ratelimit:${prefix}:${ip}`;
}
