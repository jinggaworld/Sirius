// Use the browser entry to avoid pulling node:fs into client bundles
import { Ollama } from "ollama/browser";
import { OLLAMA_CONFIG } from "./config";

export interface GenerateOptions {
  model?: string;
  temperature?: number;
  format?: "json";
}

export interface GenerateResult {
  content: string;
  model: string;
  /** Duration in milliseconds */
  duration: number;
}

export class OllamaClient {
  private client: Ollama;
  private model: string;

  constructor() {
    this.client = new Ollama({ host: OLLAMA_CONFIG.host });
    this.model = OLLAMA_CONFIG.model;
  }

  /** Low-level text generation (best for structured JSON extraction). */
  async generate(
    prompt: string,
    options?: GenerateOptions
  ): Promise<GenerateResult> {
    const response = await this.client.generate({
      model: options?.model ?? this.model,
      prompt,
      options: {
        temperature: options?.temperature ?? OLLAMA_CONFIG.temperature,
      },
      ...(options?.format === "json" && { format: "json" }),
    });

    return {
      content: response.response,
      model: response.model,
      duration: response.total_duration / 1_000_000, // ns → ms
    };
  }

  /** Multi-turn conversation (good for guided classification). */
  async chat(
    messages: Array<{
      role: "system" | "user" | "assistant";
      content: string;
    }>
  ): Promise<{ content: string; model: string }> {
    const response = await this.client.chat({
      model: this.model,
      messages,
      options: {
        temperature: OLLAMA_CONFIG.temperature,
      },
    });

    return {
      content: response.message.content,
      model: response.model,
    };
  }
}

export const ollama = new OllamaClient();
