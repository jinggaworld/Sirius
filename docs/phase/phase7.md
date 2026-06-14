# Phase 7: Local LLM with Ollama Qwen for Parsing

> **Goal:** Set up and integrate Ollama with Qwen 2.5 3B as a local intent parsing engine. This handles fast, private, offline-capable natural language understanding for user commands before passing complex reasoning to Venice AI.

---

## 7.1 Architecture: Why Local + Cloud?

```
User Input
    │
    ▼
┌─────────────────────┐
│  Ollama + Qwen 2.5  │  ◀── Fast, private, offline
│  3B (Local)         │      Intent classification
│                     │      Parameter extraction
│  Task: Intent       │      Budget parsing
│  Classification     │      Entity recognition
└──────────┬──────────┘
           │
           │ Complex / needs research?
           ├──────────────┐
           ▼              ▼
    ┌────────────┐   ┌──────────┐
    │ Venice AI  │   │ Execute  │
    │ (Research) │   │ (Booking)│
    └────────────┘   └──────────┘
```

## 7.2 Installing Ollama & Qwen

```bash
# Install Ollama (Windows)
# Download from https://ollama.com/download/windows

# Pull Qwen 2.5 3B
ollama pull qwen2.5:3b

# Verify installation
ollama list

# Test inference
ollama run qwen2.5:3b "Extract destination and dates from: 'Carikan hotel di Bali tanggal 20 Juli'"

# Optional: Pull larger model for better parsing
ollama pull qwen2.5:7b
```

## 7.3 Ollama Client Setup

```typescript
// src/lib/ollama/config.ts
export const OLLAMA_CONFIG = {
  host: process.env.OLLAMA_HOST ?? "http://localhost:11434",
  model: process.env.OLLAMA_MODEL ?? "qwen2.5:3b",
  fallbackModel: "qwen2.5:7b",
  temperature: 0.1, // Low temperature for deterministic parsing
  maxTokens: 512,
} as const;
```

```typescript
// src/lib/ollama/client.ts
import { Ollama } from "ollama";
import { OLLAMA_CONFIG } from "./config";

export class OllamaClient {
  private client: Ollama;
  private model: string;

  constructor() {
    this.client = new Ollama({ host: OLLAMA_CONFIG.host });
    this.model = OLLAMA_CONFIG.model;
  }

  async generate(prompt: string, options?: {
    model?: string;
    temperature?: number;
    format?: "json";
  }) {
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
      duration: response.total_duration / 1_000_000, // ms
    };
  }

  async chat(messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }>) {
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
```

## 7.4 Intent Classification System

```typescript
// src/lib/ollama/intent-classifier.ts
export type Intent = 
  | "search_hotel"
  | "book_hotel" 
  | "check_budget"
  | "modify_booking"
  | "cancel_booking"
  | "research_destination"
  | "plan_itinerary"
  | "check_permission_status"
  | "unknown";

export interface ParsedIntent {
  intent: Intent;
  confidence: number;
  entities: {
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    budget?: number;
    currency?: string;
    preferences?: string[];
    bookingId?: string;
  };
  rawInput: string;
}

const INTENT_CLASSIFICATION_PROMPT = `You are an intent classification system for a travel booking AI assistant.
Analyze the user's message and extract structured information.

Available intents:
- search_hotel: User wants to find hotel options
- book_hotel: User wants to book a specific hotel
- check_budget: User wants to check their spending limit or remaining budget
- modify_booking: User wants to change an existing booking
- cancel_booking: User wants to cancel a booking
- research_destination: User wants general info about a destination
- plan_itinerary: User wants a day-by-day itinerary
- check_permission_status: User wants to check their agent permissions

Respond ONLY with a JSON object:
{
  "intent": "search_hotel",
  "confidence": 0.95,
  "entities": {
    "destination": "Bali",
    "checkIn": "2026-07-20",
    "checkOut": null,
    "budget": 50,
    "currency": "USD",
    "preferences": ["beach", "pool"]
  }
}

If no entities found, set confidence to 0 and intent to "unknown".`;

export async function classifyIntent(userInput: string): Promise<ParsedIntent> {
  const response = await ollama.generate(
    `${INTENT_CLASSIFICATION_PROMPT}\n\nUser message: "${userInput}"`,
    { format: "json", temperature: 0.1 }
  );

  try {
    const parsed = JSON.parse(response.content);
    return {
      intent: parsed.intent ?? "unknown",
      confidence: parsed.confidence ?? 0,
      entities: parsed.entities ?? {},
      rawInput: userInput,
    };
  } catch {
    return {
      intent: "unknown",
      confidence: 0,
      entities: {},
      rawInput: userInput,
    };
  }
}
```

## 7.5 Bahasa Indonesia Support

Since user inputs are in Bahasa Indonesia:

```typescript
// src/lib/ollama/prompts/bahasa.ts
export const BAHASA_SYSTEM_PROMPT = `Anda adalah asisten pemrosesan bahasa untuk agen perjalanan AI.
Tugas Anda adalah memahami input dalam Bahasa Indonesia dan mengekstrak informasi perjalanan.

Contoh:
"Carikan hotel di Bali tanggal 20 Juli, bayar otomatis di bawah $50/malam"
→ search_hotel, destination: Bali, date: 20 Juli 2026, budget: $50 USD/night

"Pesen hotel A saja"
→ book_hotel, hotel: hotel A

"Cek sisa budget saya"
→ check_budget

Selalu gunakan Bahasa Indonesia untuk memahami konteks, tapi output JSON dalam Bahasa Inggris.`;

/**
 * Indonesian date expressions parser
 */
export function parseIndonesianDate(expression: string): string | null {
  const dateMap: Record<string, string> = {
    "senin": "Monday", "selasa": "Tuesday", "rabu": "Wednesday",
    "kamis": "Thursday", "jumat": "Friday", "sabtu": "Saturday",
    "minggu": "Sunday",
    "januari": "01", "februari": "02", "maret": "03",
    "april": "04", "mei": "05", "juni": "06",
    "juli": "07", "agustus": "08", "september": "09",
    "oktober": "10", "november": "11", "desember": "12",
    "besok": "", "lusa": "", "minggu depan": "",
  };

  // Let the LLM handle date parsing via the intent classification
  return null;
}
```

## 7.6 Multi-Stage Parsing Pipeline

```typescript
// src/lib/ollama/pipeline.ts
import { classifyIntent, type ParsedIntent } from "./intent-classifier";
import { ollama } from "./client";

interface ParsingResult {
  intent: ParsedIntent;
  entitiesDetailed: Record<string, any>;
  requiresVeniceResearch: boolean;
}

/**
 * Multi-stage parsing pipeline:
 * Stage 1: Fast intent classification (Qwen 3B)
 * Stage 2: Entity extraction and validation
 * Stage 3: Decide if Venice AI research is needed
 */
export async function parseUserInput(userInput: string): Promise<ParsingResult> {
  // Stage 1: Classify intent
  const intent = await classifyIntent(userInput);

  // Stage 2: Extract detailed entities if confidence is high enough
  if (intent.confidence > 0.7) {
    const detailedEntities = await extractDetailedEntities(userInput, intent.intent);
    intent.entities = { ...intent.entities, ...detailedEntities };
  }

  // Stage 3: Determine if Venice AI research is needed
  const requiresVeniceResearch = [
    "search_hotel",
    "research_destination",
    "plan_itinerary",
  ].includes(intent.intent);

  return {
    intent,
    entitiesDetailed: intent.entities,
    requiresVeniceResearch,
  };
}

async function extractDetailedEntities(
  userInput: string,
  intent: string
): Promise<Record<string, any>> {
  const response = await ollama.generate(
    `Extract ALL travel-related entities from this ${intent} request:
"${userInput}"

Return as JSON with these possible fields (only include what's present):
{
  "destination": "string",
  "checkIn": "ISO date or natural language date",
  "checkOut": "ISO date or null",
  "guests": number,
  "rooms": number,
  "maxBudget": number,
  "currency": "USD",
  "preferences": ["string"],
  "requirements": ["string"],
  "specificHotel": "string or null"
}`,
    { format: "json" }
  );

  try {
    return JSON.parse(response.content);
  } catch {
    return {};
  }
}
```

## 7.7 Ollama Health Check

```typescript
// src/lib/ollama/health.ts
import { OLLAMA_CONFIG } from "./config";

export interface OllamaHealthStatus {
  available: boolean;
  modelLoaded: boolean;
  responseTime: number;
  error?: string;
}

export async function checkOllamaHealth(): Promise<OllamaHealthStatus> {
  const startTime = Date.now();

  try {
    // Check if Ollama is running
    const listResponse = await fetch(`${OLLAMA_CONFIG.host}/api/tags`);
    const listData = await listResponse.json();

    const models = listData.models?.map((m: any) => m.name) ?? [];
    const modelLoaded = models.some((name: string) =>
      name.startsWith(OLLAMA_CONFIG.model)
    );

    return {
      available: true,
      modelLoaded,
      responseTime: Date.now() - startTime,
    };
  } catch (error: any) {
    return {
      available: false,
      modelLoaded: false,
      responseTime: Date.now() - startTime,
      error: error.message ?? "Connection failed",
    };
  }
}
```

## 7.8 Ollama Status Component

```tsx
// src/components/ollama/OllamaStatus.tsx
"use client";

import { useState, useEffect } from "react";
import { checkOllamaHealth } from "@/lib/ollama/health";

export function OllamaStatus() {
  const [status, setStatus] = useState<{
    available: boolean;
    modelLoaded: boolean;
    responseTime: number;
  } | null>(null);

  useEffect(() => {
    const check = async () => {
      const result = await checkOllamaHealth();
      setStatus(result);
    };
    check();
    const interval = setInterval(check, 30_000);
    return () => clearInterval(interval);
  }, []);

  if (!status) return <div>Checking Ollama...</div>;

  return (
    <div className="flex items-center gap-2 text-sm">
      <span
        className={`h-2 w-2 rounded-full ${
          status.available ? "bg-green-500" : "bg-red-500"
        }`}
      />
      <span>
        {status.available
          ? `Ollama ${status.modelLoaded ? "✅" : "⚠️ (model loading...)"}`
          : "Ollama offline"}
      </span>
      {status.available && (
        <span className="text-muted-foreground">
          ({status.responseTime}ms)
        </span>
      )}
    </div>
  );
}
```

## 7.9 Performance Optimization

```typescript
// src/lib/ollama/cache.ts
/**
 * Simple cache for frequent intent classifications
 */
const intentCache = new Map<string, {
  result: any;
  timestamp: number;
}>();

const CACHE_TTL = 5000; // 5 seconds

export function getCachedIntent(input: string): any | null {
  const cached = intentCache.get(input);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.result;
  }
  intentCache.delete(input);
  return null;
}

export function setCachedIntent(input: string, result: any): void {
  intentCache.set(input, { result, timestamp: Date.now() });
  
  // Clean old entries if cache gets too large
  if (intentCache.size > 100) {
    const now = Date.now();
    for (const [key, value] of intentCache) {
      if (now - value.timestamp > CACHE_TTL) {
        intentCache.delete(key);
      }
    }
  }
}
```

## 7.10 Deliverables Checklist

- [ ] Ollama installed and running
- [ ] Qwen 2.5 3B model pulled and responding
- [ ] Intent classification works for all defined intents
- [ ] Entity extraction extracts dates, budgets, destinations
- [ ] Bahasa Indonesia input support
- [ ] Multi-stage parsing pipeline
- [ ] Ollama health check endpoint
- [ ] Cache for frequent intent classifications
- [ ] Fallback when Ollama is offline (use Venice AI instead)

---

**Next Phase:** [Phase 8 - Agent Orchestration Core](phase8.md)
