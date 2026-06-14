import { NextRequest, NextResponse } from "next/server";
import { getRelayerUrl } from "@/lib/oneshot/config";
import { checkRateLimit, getRateLimitKey } from "@/lib/security/rate-limiter";

/**
 * GET /api/oneshot/fees?chainId=8453
 *
 * Server-side proxy for 1Shot relayer fee data.
 * Client-side components call this instead of hitting the
 * external 1Shot API directly (which would cause CORS errors).
 *
 * Per the 1Shot OpenRPC spec:
 * - chainId must be a string
 * - A token address is required for fee quotes
 */
export async function GET(request: NextRequest) {
  // Rate limit: 30 requests/min per IP
  const rateKey = getRateLimitKey(request, "oneshot-fees");
  const rateResult = checkRateLimit(rateKey, {
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rateResult.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const chainId = String(
    request.nextUrl.searchParams.get("chainId") ?? "11155111",
  );
  const token =
    request.nextUrl.searchParams.get("token") ??
    "0xb8e57c52bb01054561f01b9cad0bccac71379f84"; // Sepolia MockUSDC
  const baseUrl =
    process.env.ONESHOT_RELAYER_URL ?? getRelayerUrl(Number(chainId));

  try {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_getFeeData",
        params: [
          {
            chainId,
            token,
          },
        ],
      }),
      // Short timeout so the UI doesn't hang
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `1Shot API returned ${response.status}` },
        { status: 502 },
      );
    }

    const json = await response.json();

    if (json.error) {
      return NextResponse.json(
        {
          error: json.error.message ?? "Fee data unavailable",
          code: json.error.code ?? "UNKNOWN",
        },
        { status: 502 },
      );
    }

    return NextResponse.json(json.result);
  } catch (error: unknown) {
    const msg =
      error instanceof Error
        ? error.message
        : "Failed to contact 1Shot relayer";
    console.error("[1Shot Proxy] Error:", msg);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
