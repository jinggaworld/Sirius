export const VENICE_CONFIG = {
  /** Base URL for the Venice AI REST API (OpenAI-compatible). */
  baseUrl:
    process.env.VENICE_API_BASE_URL ?? "https://api.venice.ai/api/v1",

  /** Default reasoning model – strong for travel research. */
  defaultModel: "kimi-k2-6",

  /** Fallback model – good enough at lower cost. */
  fallbackModel: "qwen-25-72b",

  /** Max tokens for agent responses. */
  maxTokens: 4096,

  /** Low temperature for structured / function-calling tasks. */
  temperature: 0.3,
} as const;
