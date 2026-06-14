import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/x402/proxy
 *
 * Lightweight server-side proxy that forwards requests to an external
 * API with the server-held API key.
 *
 * Delegation validation & budget deduction happen **client-side**
 * before calling this endpoint (see `src/lib/agent/handlers/booking.ts`).
 * The server only acts as a key-gate so the secret API key is never
 * exposed to the browser.
 */
export async function POST(request: NextRequest) {
  try {
    const body: {
      apiEndpoint: string;
      apiParams: Record<string, unknown>;
    } = await request.json();

    const { apiEndpoint, apiParams } = body;

    if (!apiEndpoint) {
      return NextResponse.json(
        { error: "Missing apiEndpoint" },
        { status: 400 }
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
