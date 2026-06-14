import { NextRequest, NextResponse } from "next/server";
import { VeniceClient } from "@/lib/venice/client";
import { checkRateLimit, getRateLimitKey } from "@/lib/security/rate-limiter";
import { sanitizeUserInput, stripPromptInjection } from "@/lib/security/input-sanitizer";

const venice = new VeniceClient();

/**
 * POST /api/venice/chat
 *
 * Proxies chat completion requests to Venice AI from the server side,
 * keeping the API key hidden from the browser. Includes rate limiting
 * and prompt injection sanitization.
 *
 * If Venice returns a 402 Payment Required (when using x402), the
 * client can detect this and trigger an x402 payment flow.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limit: 60 requests/min per IP
    const rateKey = getRateLimitKey(request, "venice");
    const rateResult = checkRateLimit(rateKey, { maxRequests: 60, windowMs: 60_000 });
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 },
      );
    }

    const body: {
      messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
      enableWebSearch?: boolean;
      model?: string;
    } = await request.json();

    // Sanitize all user messages (system messages are controlled by the app)
    const messages = body.messages.map((msg) => ({
      ...msg,
      content:
        msg.role === "user"
          ? stripPromptInjection(sanitizeUserInput(msg.content, 4000))
          : msg.content,
    }));

    const { enableWebSearch, model } = body;

    const response = await venice.chat(messages, {
      enableWebSearch: enableWebSearch ?? false,
      model: model ?? "kimi-k2-6",
    });

    return NextResponse.json(response);
  } catch (error: unknown) {
    console.error("Venice API error:", error);

    // Detect 402 Payment Required (x402 flow)
    if (
      error &&
      typeof error === "object" &&
      "status" in error &&
      (error as { status: number }).status === 402
    ) {
      return NextResponse.json(
        { error: "Payment required", x402: true },
        { status: 402 },
      );
    }

    return NextResponse.json(
      { error: "AI service error" },
      { status: 500 },
    );
  }
}
