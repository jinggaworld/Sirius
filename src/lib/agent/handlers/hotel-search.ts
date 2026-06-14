import { researchHotels } from "@/lib/venice/agent-functions";
import type { ActionTracker, AgentAction } from "../actions";
import type { ParsingResult } from "@/lib/ollama/pipeline";

export async function handleHotelSearch(
  parsed: ParsingResult,
  actions: ActionTracker
): Promise<{ response: string; actions: AgentAction[] }> {
  const destination = parsed.intent.entities.destination ?? "unknown";
  const budget = parsed.intent.entities.budget ?? 200;
  const checkIn = parsed.intent.entities.checkIn ?? "next week";
  const checkOut = parsed.intent.entities.checkOut ?? "next week + 3 days";
  const preferences = parsed.intent.entities.preferences ?? [];

  const actionDesc = `Searching hotels in ${destination}`;
  actions.startAction("research", actionDesc);

  try {
    const results = await researchHotels({
      destination,
      checkIn,
      checkOut,
      maxBudgetPerNight: budget,
      preferences,
    });

    actions.completeAction(actionDesc, results);

    const recommendations = results.recommendations ?? [];

    if (recommendations.length === 0) {
      return {
        response: `I couldn't find any hotels in ${destination} within your budget of $${budget}/night. Try increasing the budget or changing your dates.`,
        actions: actions.all,
      };
    }

    let response = `I found ${recommendations.length} options in ${destination}:\n\n`;
    recommendations.forEach((hotel, i) => {
      response += `${i + 1}. **${hotel.name}**\n`;
      response += `   💰 $${hotel.pricePerNight}/night\n`;
      response += `   ⭐ ${hotel.rating}/10\n`;
      response += `   📍 ${hotel.location}\n`;
      response += `   🏷️ ${(hotel.keyAmenities ?? []).slice(0, 3).join(", ")}\n\n`;
    });

    response += `Total estimated cost: $${results.totalEstimatedCost}\n`;
    response += "Would you like me to book any of these options?";

    return { response, actions: actions.all };
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    actions.failAction(actionDesc, errMsg);
    return {
      response: `I couldn't search hotels: ${errMsg}. Please check your permissions and budget.`,
      actions: actions.all,
    };
  }
}
