export const AI_CONFIG = {
  /** Groq API — OpenAI-compatible fast inference, free tier. */
  groqBaseUrl:
    process.env.GROQ_API_BASE_URL ?? "https://api.groq.com/openai/v1",

  /** Default model – strong general-purpose model on Groq free tier. */
  groqDefaultModel: "llama-3.3-70b-versatile",

  /** Fallback for simpler / cheaper tasks. */
  groqFallbackModel: "llama-3.1-8b-instant",

  /** Low temperature for structured / function-calling tasks. */
  groqTemperature: 0.3,

  /** Max tokens for agent responses. */
  groqMaxTokens: 4096,

  /** Tavily Search — 1,000 free credits/month, no CC required. */
  tavilyApiKey: process.env.TAVILY_API_KEY ?? "",

  /** Max search results per query. */
  tavilyMaxResults: 5,
} as const;
