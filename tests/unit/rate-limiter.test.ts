import { describe, it, expect, beforeEach } from "vitest";
import { checkRateLimit, store } from "@/lib/security/rate-limiter";

describe("Rate Limiter", () => {
  beforeEach(() => {
    store.clear();
  });

  it("should allow requests under the limit", () => {
    const result = checkRateLimit("test-key", { maxRequests: 5, windowMs: 60_000 });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("should block requests over the limit", () => {
    const config = { maxRequests: 3, windowMs: 60_000 };

    expect(checkRateLimit("test-key", config).allowed).toBe(true);
    expect(checkRateLimit("test-key", config).allowed).toBe(true);
    expect(checkRateLimit("test-key", config).allowed).toBe(true);

    const result = checkRateLimit("test-key", config);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.resetAt).toBeGreaterThan(Date.now());
  });

  it("should treat different keys independently", () => {
    const config = { maxRequests: 2, windowMs: 60_000 };

    expect(checkRateLimit("key-a", config).allowed).toBe(true);
    expect(checkRateLimit("key-a", config).allowed).toBe(true);
    expect(checkRateLimit("key-a", config).allowed).toBe(false);

    expect(checkRateLimit("key-b", config).allowed).toBe(true);
  });

  it("should expire old timestamps", async () => {
    const config = { maxRequests: 2, windowMs: 50 };

    expect(checkRateLimit("test-key", config).allowed).toBe(true);
    expect(checkRateLimit("test-key", config).allowed).toBe(true);
    expect(checkRateLimit("test-key", config).allowed).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(checkRateLimit("test-key", config).allowed).toBe(true);
  });
});
