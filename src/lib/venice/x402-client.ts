import { createX402Client, type X402ClientInstance } from "@/lib/x402/client";
import { VENICE_CONFIG } from "./config";

export interface ChatParams {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatResult {
  content: string;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Venice AI client that uses x402 for automatic per-request
 * micropayments instead of a static API key.
 *
 * When the Venice endpoint returns HTTP 402, the underlying
 * x402 fetch wrapper automatically submits a USDC payment
 * using the user's ERC-7710 delegation and retries the request.
 */
export class VeniceX402Client {
  private x402Fetch!: typeof fetch;
  private baseUrl: string;
  private ready: Promise<void>;

  constructor(smartAccount: unknown) {
    this.baseUrl = VENICE_CONFIG.baseUrl;

    // Initialise the x402 client asynchronously
    this.ready = createX402Client(smartAccount).then((x402) => {
      this.x402Fetch = x402.fetch;
    });
  }

  /** Wait for the underlying x402 client to initialise. */
  async waitForReady(): Promise<void> {
    await this.ready;
  }

  async chatCompletion(params: ChatParams): Promise<ChatResult> {
    await this.ready; // ensure x402 is initialised

    const response = await this.x402Fetch(
      `${this.baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: params.model,
          messages: params.messages,
          temperature: params.temperature ?? VENICE_CONFIG.temperature,
          max_tokens: params.maxTokens ?? VENICE_CONFIG.maxTokens,
          venice_parameters: {
            enable_web_search: false,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Venice API error: ${response.status} ${response.statusText}`
      );
    }

    const json = await response.json();

    return {
      content: json.choices?.[0]?.message?.content ?? "",
      model: json.model ?? params.model,
      usage: json.usage,
    };
  }
}
