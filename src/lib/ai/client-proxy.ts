/**
 * Client-safe AI service proxy.
 *
 * Routes requests through /api/ai/chat to keep the API keys
 * (GROQ_API_KEY, TAVILY_API_KEY) server-side.
 */

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface AIChatOptions {
  enableWebSearch?: boolean;
  model?: string;
  temperature?: number;
}

interface AIChatResponse {
  content: string;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  } | null;
}

/**
 * Send a chat request to the AI service via the server-side proxy.
 * Keeps API keys (GROQ, Tavily) hidden from the browser.
 */
export async function aiChat(
  messages: ChatMessage[],
  options?: AIChatOptions,
): Promise<AIChatResponse> {
  const response = await fetch("/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
      enableWebSearch: options?.enableWebSearch ?? false,
      model: options?.model,
      temperature: options?.temperature,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({
      error: `AI service returned ${response.status}`,
    }));
    throw new Error(err.error ?? `AI service returned ${response.status}`);
  }

  return response.json();
}
