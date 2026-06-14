import type { ParsingResult } from "@/lib/ollama/pipeline";

/**
 * When the intent parser returns low confidence or missing critical
 * fields, this function builds a helpful response asking the user
 * for the missing information.
 */
export async function requestClarification(
  parsed: ParsingResult
): Promise<string> {
  const missingFields: string[] = [];
  const intent = parsed.intent.intent;
  const entities = parsed.intent.entities;

  switch (intent) {
    case "search_hotel":
      if (!entities.destination) missingFields.push("destination");
      if (!entities.budget) missingFields.push("budget");
      if (!entities.checkIn) missingFields.push("check-in date");
      break;

    case "book_hotel":
      if (!entities.bookingId && !entities.destination)
        missingFields.push("which hotel to book");
      break;

    case "plan_itinerary":
      if (!entities.destination) missingFields.push("destination");
      if (!entities.budget) missingFields.push("budget");
      break;
  }

  if (missingFields.length > 0) {
    return (
      `I need a few more details to help you:\n` +
      missingFields.map((f) => `- ${f}`).join("\n") +
      `\n\nCould you please provide them?`
    );
  }

  return (
    "I'm not sure I understood. Could you rephrase your request?\n\n" +
    "Example: 'Carikan hotel di Bali tanggal 20 Juli, budget $50 per malam'"
  );
}
