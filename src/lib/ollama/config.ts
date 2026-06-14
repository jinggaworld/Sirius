export const OLLAMA_CONFIG = {
  /** Ollama server host (defaults to localhost). */
  host: process.env.OLLAMA_HOST ?? "http://localhost:11434",
  /** Fast, private model for intent classification. */
  model: process.env.OLLAMA_MODEL ?? "qwen2.5-coder:3b",
  /** Larger fallback if 3B isn't accurate enough. */
  fallbackModel: "qwen2.5:7b",
  /** Low temperature for deterministic parsing. */
  temperature: 0.1,
  /** Max tokens for parsing responses (keep small for speed). */
  maxTokens: 512,
} as const;
