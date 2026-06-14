import { venice } from "./client";

export interface BookingVerification {
  isLegitimate: boolean;
  confidence: number;
  warnings: string[];
  alternativeSuggestions?: string[];
}

/**
 * Use Venice AI with web search to verify a hotel booking option.
 * Checks reviews, scam indicators, price reasonableness, etc.
 */
export async function verifyBooking(
  hotelName: string,
  website: string
): Promise<BookingVerification> {
  const response = await venice.chat(
    [
      {
        role: "system",
        content: `You are a booking verification assistant. Research the given hotel and website to determine if it's legitimate. Check for:
- Verified reviews on multiple platforms
- Known scam indicators
- Price reasonableness
- Business registration
- Customer complaints

Respond ONLY with a JSON object matching the BookingVerification interface:
{
  "isLegitimate": boolean,
  "confidence": number (0-1),
  "warnings": string[],
  "alternativeSuggestions": string[]
}`,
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

  try {
    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as BookingVerification;
    }
  } catch {
    // fall through
  }

  return {
    isLegitimate: false,
    confidence: 0,
    warnings: ["Unable to parse verification from AI response."],
  };
}
