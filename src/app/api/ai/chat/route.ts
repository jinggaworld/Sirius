import { NextRequest, NextResponse } from "next/server";
import { AIServer } from "@/lib/ai/server";
import { checkRateLimit, getRateLimitKey } from "@/lib/security/rate-limiter";
import { sanitizeUserInput, stripPromptInjection } from "@/lib/security/input-sanitizer";

const ai = new AIServer();

/**
 * POST /api/ai/chat
 *
 * Proxies chat completion requests to Groq (LLM) + Tavily (web search)
 * from the server side, keeping API keys hidden from the browser.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limit: 60 requests/min per IP
    const rateKey = getRateLimitKey(request, "ai");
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
      temperature?: number;
    } = await request.json();

    // Sanitize all user messages
    const messages = body.messages.map((msg) => ({
      ...msg,
      content:
        msg.role === "user"
          ? stripPromptInjection(sanitizeUserInput(msg.content, 4000))
          : msg.content,
    }));

    const { enableWebSearch, model, temperature } = body;

    const response = await ai.chat(messages, {
      enableWebSearch: enableWebSearch ?? false,
      model: model ?? undefined,
      ...(temperature !== undefined && { temperature }),
    });

    return NextResponse.json(response);
  } catch (error: unknown) {
    console.error("AI service error:", error);

    const message =
      error instanceof Error ? error.message : "AI service error";

    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
