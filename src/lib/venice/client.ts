import OpenAI from "openai";
import { VENICE_CONFIG } from "./config";

export interface ChatOptions {
  model?: string;
  temperature?: number;
  enableWebSearch?: boolean;
  maxTokens?: number;
}

export interface ChatResponse {
  content: string;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  } | null;
  veniceHeaders?: {
    balance?: string;
    rateLimit?: string;
  };
}

export class VeniceClient {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      baseURL: VENICE_CONFIG.baseUrl,
      apiKey: process.env.VENICE_API_KEY ?? "no-key",
      dangerouslyAllowBrowser: true,
    });
  }

  async chat(
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    options?: ChatOptions
  ): Promise<ChatResponse> {
    const response = await this.client.chat.completions.create({
      model: options?.model ?? VENICE_CONFIG.defaultModel,
      messages,
      temperature: options?.temperature ?? VENICE_CONFIG.temperature,
      max_tokens: options?.maxTokens ?? VENICE_CONFIG.maxTokens,
      ...(options?.enableWebSearch && {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        venice_parameters: { enable_web_search: true } as any,
      }),
    });

    return {
      content: response.choices[0]?.message?.content ?? "",
      model: response.model,
      usage: response.usage,
      veniceHeaders: {
        // The OpenAI SDK doesn't expose raw headers in a typed way;
        // these are captured server-side in the API route.
        balance: (response as any)?.headers?.["x-venice-balance-usd"],
        rateLimit: (response as any)?.headers?.["x-ratelimit-remaining"],
      },
    };
  }
}

export const venice = new VeniceClient();
