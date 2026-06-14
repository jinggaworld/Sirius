import { aiChat } from "./client-proxy";
import {
  TRAVEL_RESEARCH_SYSTEM_PROMPT,
  ITINERARY_SYSTEM_PROMPT,
} from "./prompts/travel-research";

export interface ResearchQuery {
  destination: string;
  checkIn: string;
  checkOut: string;
  maxBudgetPerNight: number;
  preferences: string[];
}

export interface ResearchResult {
  recommendations: Array<{
    name: string;
    pricePerNight: number;
    currency: string;
    rating: number;
    location: string;
    keyAmenities: string[];
    notes: string;
  }>;
  totalEstimatedCost: number;
  currency: string;
  researchDate: string;
  raw?: string;
}

/**
 * Use AI (Groq + Tavily web search) to find hotel options.
 * Routes through the server-side proxy to keep API keys secure.
 */
export async function researchHotels(
  query: ResearchQuery,
): Promise<ResearchResult> {
  const response = await aiChat(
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
    },
  );

  return extractJsonFromResponse<ResearchResult>(response.content);
}

/**
 * Use AI (Groq + Tavily) to plan an itinerary.
 */
export async function planItinerary(
  destination: string,
  duration: number,
  budget: string,
): Promise<Record<string, unknown>> {
  const response = await aiChat(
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
    },
  );

  return extractJsonFromResponse<Record<string, unknown>>(response.content);
}

/**
 * Attempt to extract a JSON object from an AI response.
 * Falls back to wrapping the raw text in `{ raw: content }`.
 */
function extractJsonFromResponse<T>(content: string): T {
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as T;
    }
  } catch {
    // Fall through to raw fallback
  }
  return { raw: content } as unknown as T;
}
