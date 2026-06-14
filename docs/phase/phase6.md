# Phase 6: Venice AI Integration

> **Goal:** Integrate Venice AI as the primary reasoning engine for the Sirius agent. Venice provides uncensored, privacy-focused AI with web search capabilities and x402 payment support.

---

## 6.1 Venice AI Overview

**Venice AI** offers an OpenAI-compatible API with:

- **250+ models** including frontier models (Kimi K2.6, Claude Opus, GPT-5)
- **Web search & scraping** via `venice_parameters`
- **x402 payments** — pay per request with USDC on Base
- **Privacy-first** — no prompt logging
- **Uncensored** models available

### Available Models for Travel Agent

| Model ID | Use Case | Cost |
|----------|----------|------|
| `kimi-k2-6` | Complex reasoning (itinerary planning) | Higher |
| `openai-gpt-55` | General conversation | Medium |
| `qwen-25-72b` | Structured output extraction | Lower |
| `llama-4-70b` | Budget-conscious reasoning | Lowest |

## 6.2 Venice Client Setup

```typescript
// src/lib/venice/config.ts
export const VENICE_CONFIG = {
  baseUrl: "https://api.venice.ai/api/v1",
  defaultModel: "kimi-k2-6",
  fallbackModel: "qwen-25-72b",
  maxTokens: 4096,
  temperature: 0.3, // Lower for structured tasks
} as const;

export function getVeniceHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (process.env.VENICE_API_KEY) {
    headers["Authorization"] = `Bearer ${process.env.VENICE_API_KEY}`;
  }

  return headers;
}
```

```typescript
// src/lib/venice/client.ts
import OpenAI from "openai";
import { VENICE_CONFIG } from "./config";

export class VeniceClient {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      baseURL: VENICE_CONFIG.baseUrl,
      apiKey: process.env.VENICE_API_KEY ?? "no-key",
      dangerouslyAllowBrowser: true, // For client-side usage (with x402)
    });
  }

  async chat(
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    options?: {
      model?: string;
      temperature?: number;
      enableWebSearch?: boolean;
      maxTokens?: number;
    }
  ) {
    const response = await this.client.chat.completions.create({
      model: options?.model ?? VENICE_CONFIG.defaultModel,
      messages,
      temperature: options?.temperature ?? VENICE_CONFIG.temperature,
      max_tokens: options?.maxTokens ?? VENICE_CONFIG.maxTokens,
      ...(options?.enableWebSearch && {
        venice_parameters: {
          enable_web_search: true,
        },
      }),
    });

    return {
      content: response.choices[0]?.message?.content ?? "",
      model: response.model,
      usage: response.usage,
      veniceHeaders: {
        balance: response.headers?.["x-venice-balance-usd"],
        rateLimit: response.headers?.["x-ratelimit-remaining"],
      },
    };
  }
}

export const venice = new VeniceClient();
```

## 6.3 Venice AI Skills Integration

Clone and use Venice skills for structured interactions:

```bash
# Clone Venice skills repository
git clone https://github.com/veniceai/skills.git docs/venice-skills

# Key skills for our use case:
# venice-chat - General chat completions
# venice-x402 - x402 payment handling
# venice-augment - Web search & scraping
# venice-models - Model listing & info
```

```typescript
// src/lib/venice/skills.ts
import { readFileSync } from "fs";
import path from "path";

/**
 * Load relevant Venice skills for the agent context
 */
export function loadVeniceSkills(): string {
  const skillsDir = path.join(process.cwd(), "docs", "venice-skills");
  const relevantSkills = [
    "venice-chat/SKILL.md",
    "venice-x402/SKILL.md",
    "venice-augment/SKILL.md",
  ];

  return relevantSkills
    .map((skillFile) => {
      try {
        return readFileSync(path.join(skillsDir, skillFile), "utf-8");
      } catch {
        return `/* ${skillFile} not found */`;
      }
    })
    .join("\n\n");
}
```

## 6.4 Travel Research Prompts

```typescript
// src/lib/venice/prompts/travel-research.ts
export const TRAVEL_RESEARCH_SYSTEM_PROMPT = `You are an expert travel research assistant. Your role is to:

1. Research destinations based on user preferences
2. Find hotel accommodations within specified budgets
3. Analyze pricing, ratings, amenities, and location
4. Provide structured recommendations
5. Always include: price in USD, rating out of 10, key amenities, location notes

When researching:
- Use web search for real-time pricing and availability
- Cross-reference multiple sources
- Verify hotel legitimacy
- Consider seasonal pricing variations
- Note any special deals or discounts

Output format:
{
  "recommendations": [
    {
      "name": "string",
      "pricePerNight": number,
      "currency": "USD",
      "rating": number,
      "location": "string",
      "keyAmenities": string[],
      "notes": "string"
    }
  ],
  "totalEstimatedCost": number,
  "currency": "USD",
  "researchDate": "ISO date"
}`;

export const ITINERARY_SYSTEM_PROMPT = `You are an expert itinerary planner. Given travel dates, destination, and budget constraints:

1. Plan a day-by-day itinerary
2. Include:
   - Activities and attractions
   - Estimated costs per activity
   - Meal recommendations
   - Transportation tips
3. Optimize routing between activities
4. Consider weather and peak hours
5. Provide budget tracking per day

Output in structured JSON format with daily breakdowns.`;
```

## 6.5 Venice Agent Functions

```typescript
// src/lib/venice/agent-functions.ts
import { venice } from "./client";
import { TRAVEL_RESEARCH_SYSTEM_PROMPT, ITINERARY_SYSTEM_PROMPT } from "./prompts/travel-research";

export interface ResearchQuery {
  destination: string;
  checkIn: string;
  checkOut: string;
  maxBudgetPerNight: number;
  preferences: string[];
}

export async function researchHotels(query: ResearchQuery) {
  const response = await venice.chat(
    [
      { role: "system", content: TRAVEL_RESEARCH_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Research hotels in ${query.destination}
Check-in: ${query.checkIn}
Check-out: ${query.checkOut}
Max budget: $${query.maxBudgetPerNight}/night
Preferences: ${query.preferences.join(", ")}

Please search the web for current prices and availability. Return structured recommendations.`,
      },
    ],
    {
      enableWebSearch: true,
      temperature: 0.3,
      model: "kimi-k2-6", // Use strong reasoning model for research
    }
  );

  return extractJsonFromResponse(response.content);
}

export async function planItinerary(destination: string, duration: number, budget: string) {
  const response = await venice.chat(
    [
      { role: "system", content: ITINERARY_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Plan a ${duration}-day itinerary for ${destination} with a total budget of ${budget}.
Research current attractions, restaurant recommendations, and activities.`,
      },
    ],
    {
      enableWebSearch: true,
      temperature: 0.5,
    }
  );

  return extractJsonFromResponse(response.content);
}

function extractJsonFromResponse(content: string): any {
  // Try to parse JSON from the response
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch {
    // Fallback: return raw content
  }
  return { raw: content };
}
```

## 6.6 Venice Web Search for Booking Verification

```typescript
// src/lib/venice/booking-verifier.ts
import { venice } from "./client";

export interface BookingVerification {
  isLegitimate: boolean;
  confidence: number;
  warnings: string[];
  alternativeSuggestions?: string[];
}

/**
 * Use Venice AI with web search to verify a booking option
 */
export async function verifyBooking(hotelName: string, website: string): Promise<BookingVerification> {
  const response = await venice.chat(
    [
      {
        role: "system",
        content: `You are a booking verification assistant. Research the given hotel and website to determine if it's legitimate. Check for:
- Verified reviews on multiple platforms
- Known scam indicators
- Price reasonableness
- Business registration
- Customer complaints`,
      },
      {
        role: "user",
        content: `Please verify this hotel booking option:
Hotel: ${hotelName}
Website/Business: ${website}

Search the web for reviews, complaints, and legitimacy indicators.`,
      },
    ],
    { enableWebSearch: true, temperature: 0.2 }
  );

  return extractJsonFromResponse(response.content);
}
```

## 6.7 Venice API Route (Server-side)

```typescript
// src/app/api/venice/chat/route.ts
import { NextRequest, NextResponse } from "next/server";
import { VeniceClient } from "@/lib/venice/client";

const venice = new VeniceClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, enableWebSearch, model } = body;

    const response = await venice.chat(messages, {
      enableWebSearch: enableWebSearch ?? false,
      model: model ?? "kimi-k2-6",
    });

    return NextResponse.json(response);
  } catch (error: any) {
    console.error("Venice API error:", error);

    // Check if it's a 402 payment required
    if (error?.status === 402) {
      return NextResponse.json(
        { error: "Payment required", x402: true },
        { status: 402 }
      );
    }

    return NextResponse.json(
      { error: "AI service error" },
      { status: 500 }
    );
  }
}
```

## 6.8 Model Selection Strategy

```typescript
// src/lib/venice/model-selector.ts
/**
 * Intelligently select which Venice model to use based on task complexity
 */
export function selectModel(task: {
  type: "research" | "parsing" | "verification" | "chat" | "planning";
  complexity: "low" | "medium" | "high";
}): string {
  switch (task.type) {
    case "research":
    case "planning":
      return task.complexity === "high" ? "kimi-k2-6" : "openai-gpt-55";
    case "parsing":
      return "qwen-25-72b"; // Good at structured extraction
    case "verification":
      return "llama-4-70b"; // Good enough, lower cost
    case "chat":
      return "openai-gpt-55";
    default:
      return "kimi-k2-6";
  }
}
```

## 6.9 Cost Tracking

```typescript
// src/lib/venice/cost-tracker.ts
const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "kimi-k2-6": { input: 0.002, output: 0.008 },
  "openai-gpt-55": { input: 0.0015, output: 0.006 },
  "qwen-25-72b": { input: 0.0005, output: 0.0015 },
  "llama-4-70b": { input: 0.0003, output: 0.001 },
};

export function estimateTokenCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const costs = MODEL_COSTS[model] ?? MODEL_COSTS["kimi-k2-6"];
  const total = (inputTokens / 1_000_000) * costs.input +
    (outputTokens / 1_000_000) * costs.output;
  return Number(total.toFixed(6));
}
```

## 6.10 Deliverables Checklist

- [ ] Venice client initialized (OpenAI-compatible)
- [ ] Chat completions working with `venice_parameters`
- [ ] Web search enabled for travel research
- [ ] Travel research prompts optimized for structured output
- [ ] Booking verification using Venice search
- [ ] Model selector based on task complexity
- [ ] Server-side API route for Venice calls
- [ ] Cost tracking per model
- [ ] x402 payment header detection
- [ ] Fallback model on rate limits

---

**Next Phase:** [Phase 7 - Local LLM with Ollama Qwen for Parsing](phase7.md)
