import { ollama } from "./client";

// ── Types ──────────────────────────────────────────────────────────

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

// ── Prompt ─────────────────────────────────────────────────────────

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

// ── Classifier ─────────────────────────────────────────────────────

/**
 * Classify a user's natural-language input into a structured intent.
 * Runs locally on Ollama (Qwen 2.5 3B) – fast, private, offline.
 */
export async function classifyIntent(
  userInput: string
): Promise<ParsedIntent> {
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
