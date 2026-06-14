import { classifyIntent, type ParsedIntent } from "./intent-classifier";
import { ollama } from "./client";
import { getCachedIntent, setCachedIntent } from "./cache";

export interface ParsingResult {
  intent: ParsedIntent;
  entitiesDetailed: Record<string, unknown>;
  requiresVeniceResearch: boolean;
}

/**
 * Multi-stage parsing pipeline:
 *
 * 1. **Intent classification** – Fast Qwen 3B call to classify intent
 *    and extract basic entities (destination, budget, dates).
 * 2. **Detailed entity extraction** – If confidence > 0.7, a second call
 *    digs deeper (guests, rooms, specific hotel).
 * 3. **Route decision** – Research-heavy intents are forwarded to Venice AI.
 */
export async function parseUserInput(
  userInput: string
): Promise<ParsingResult> {
  // ── Check cache first ───────────────────────────────────────────
  const cached = getCachedIntent<ParsingResult>(userInput);
  if (cached) return cached;

  // ── Stage 1: Intent classification ──────────────────────────────
  const intent = await classifyIntent(userInput);

  // ── Stage 2: Detailed entity extraction (if confident) ──────────
  if (intent.confidence > 0.7) {
    const detailed = await extractDetailedEntities(userInput, intent.intent);
    intent.entities = { ...intent.entities, ...detailed };
  }

  // ── Stage 3: Decide whether Venice AI research is needed ─────────
  const requiresVeniceResearch = (
    [
      "search_hotel",
      "research_destination",
      "plan_itinerary",
    ] as string[]
  ).includes(intent.intent);

  const result: ParsingResult = {
    intent,
    entitiesDetailed: intent.entities as Record<string, unknown>,
    requiresVeniceResearch,
  };

  // Cache for fast repeat queries
  setCachedIntent(userInput, result);

  return result;
}

/**
 * Second-stage entity extraction that asks the LLM for every possible
 * travel-related field.
 */
async function extractDetailedEntities(
  userInput: string,
  intent: string
): Promise<Record<string, unknown>> {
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
    return JSON.parse(response.content) as Record<string, unknown>;
  } catch {
    return {};
  }
}
