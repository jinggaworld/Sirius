import OpenAI from "openai";
import { AI_CONFIG } from "./config";

// ── Types ────────────────────────────────────────────────────────

export interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  enableWebSearch?: boolean;
}

export interface ChatResponse {
  content: string;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  } | null;
}

// ── Tavily Search ────────────────────────────────────────────────

interface TavilyResult {
  title: string;
  url: string;
  content: string;
  score: number;
}

interface TavilyResponse {
  results: TavilyResult[];
  answer?: string;
  query: string;
}

/**
 * Search the web via Tavily API.
 * Returns formatted search results as a context string.
 */
async function tavilySearch(query: string): Promise<{
  context: string;
  answer: string | null;
}> {
  const apiKey = AI_CONFIG.tavilyApiKey;
  if (!apiKey) {
    return { context: "", answer: null };
  }

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "basic",
      include_answer: true,
      max_results: AI_CONFIG.tavilyMaxResults,
    }),
  });

  if (!response.ok) {
    console.warn(`[Tavily] Search failed: ${response.status}`);
    return { context: "", answer: null };
  }

  const data: TavilyResponse = await response.json();

  const formatted = data.results
    .map(
      (r, i) =>
        `[${i + 1}] **${r.title}**\n   URL: ${r.url}\n   ${r.content}\n`,
    )
    .join("\n");

  return {
    context: formatted
      ? `\n\n--- Web Search Results ---\n${formatted}\n--- End Search Results ---\n`
      : "",
    answer: data.answer ?? null,
  };
}

/**
 * Extract a search query from the last user message.
 */
function extractSearchQuery(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
): string {
  // Find the last user message
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") {
      return messages[i].content.slice(0, 500);
    }
  }
  return messages[messages.length - 1]?.content ?? "";
}

/**
 * Inject search results into the messages array as a system message
 * so the LLM can reference real-time data.
 */
function injectSearchContext(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  searchContext: string,
  searchAnswer: string | null,
): Array<{ role: "system" | "user" | "assistant"; content: string }> {
  const contextMsg = `Here are the latest web search results to help answer the user:\n${searchContext}`;

  if (searchAnswer) {
    return [
      ...messages.slice(0, -1),
      {
        role: "system",
        content: `${contextMsg}\n\nQuick summary from search: ${searchAnswer}`,
      },
      messages[messages.length - 1],
    ];
  }

  return [
    ...messages.slice(0, -1),
    { role: "system", content: contextMsg },
    messages[messages.length - 1],
  ];
}

// ── AI Server ────────────────────────────────────────────────────

/**
 * Server-side AI service that combines Groq (fast LLM) with
 * Tavily (web search) as a drop-in replacement for Venice AI.
 */
export class AIServer {
  private groq: OpenAI | null = null;

  private getClient(): OpenAI {
    if (!this.groq) {
      this.groq = new OpenAI({
        baseURL: AI_CONFIG.groqBaseUrl,
        apiKey: process.env.GROQ_API_KEY ?? "",
      });
    }
    return this.groq;
  }

  async chat(
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    options?: ChatOptions,
  ): Promise<ChatResponse> {
    const model = options?.model ?? AI_CONFIG.groqDefaultModel;
    const temperature = options?.temperature ?? AI_CONFIG.groqTemperature;
    const maxTokens = options?.maxTokens ?? AI_CONFIG.groqMaxTokens;

    let finalMessages = messages;

    // If web search is enabled, fetch Tavily results and inject context
    if (options?.enableWebSearch) {
      const query = extractSearchQuery(messages);
      const { context, answer } = await tavilySearch(query);

      if (context) {
        finalMessages = injectSearchContext(messages, context, answer);
      }
    }

    const client = this.getClient();
    const response = await client.chat.completions.create({
      model,
      messages: finalMessages,
      temperature,
      max_tokens: maxTokens,
    });

    return {
      content: response.choices[0]?.message?.content ?? "",
      model: response.model,
      usage: response.usage,
    };
  }
}
