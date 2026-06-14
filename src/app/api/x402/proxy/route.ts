import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getRateLimitKey } from "@/lib/security/rate-limiter";
import { sanitizeUserInput } from "@/lib/security/input-sanitizer";

/**
 * POST /api/x402/proxy
 *
 * Lightweight server-side proxy that forwards requests to an external
 * API with the server-held API key.
 *
 * Includes rate limiting and input sanitization. Delegation validation
 * & budget deduction happen **client-side** before calling this endpoint.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limit: 30 requests/min per IP
    const rateKey = getRateLimitKey(request, "x402-proxy");
    const rateResult = checkRateLimit(rateKey, { maxRequests: 30, windowMs: 60_000 });
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 },
      );
    }

    const body: {
      apiEndpoint: string;
      apiParams: Record<string, unknown>;
    } = await request.json();

    const apiEndpoint = sanitizeUserInput(body.apiEndpoint ?? "", 500);
    const apiParams = body.apiParams ?? {};

    if (!apiEndpoint) {
      return NextResponse.json(
        { error: "Missing apiEndpoint" },
        { status: 400 },
      );
    }

    // Only allow HTTPS URLs
    if (!apiEndpoint.startsWith("https://")) {
      return NextResponse.json(
        { error: "Only HTTPS endpoints are allowed" },
        { status: 400 },
      );
    }

    // Forward with the server-side API key
    const apiKey = process.env.BOOKING_API_KEY;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }

    const externalResponse = await fetch(apiEndpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(apiParams),
    });

    const data = await externalResponse.json();

    return NextResponse.json({
      success: externalResponse.ok,
      data,
      status: externalResponse.status,
    });
  } catch (error) {
    console.error("x402 proxy error:", error);
    return NextResponse.json({ error: "Proxy error" }, { status: 500 });
  }
}
