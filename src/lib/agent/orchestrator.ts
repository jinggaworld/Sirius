import { parseUserInput } from "@/lib/ollama/pipeline";
import type { ParsingResult } from "@/lib/ollama/pipeline";
import type { AgentAction } from "./actions";
import { ActionTracker } from "./actions";
import { handleHotelSearch } from "./handlers/hotel-search";
import { handleHotelBooking } from "./handlers/booking";
import { requestClarification } from "./clarification";
import { recoverFromError } from "./recovery";
import { getActivePermission } from "@/lib/delegation/storage";

// ── Types ──────────────────────────────────────────────────────────

export type AgentState =
  | "idle"
  | "parsing"
  | "researching"
  | "executing"
  | "awaiting_confirmation"
  | "error";

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
}

export interface AgentContext {
  sessionId: string;
  state: AgentState;
  conversationHistory: Message[];
  currentIntent?: ParsingResult;
  lastAction?: string;
  error?: string;
}

// ── Agent ──────────────────────────────────────────────────────────

export class SiriusAgent {
  private context: AgentContext;
  private actionTracker = new ActionTracker();

  constructor(sessionId: string) {
    this.context = {
      sessionId,
      state: "idle",
      conversationHistory: [],
    };
  }

  get state(): AgentState {
    return this.context.state;
  }

  get history(): Message[] {
    return [...this.context.conversationHistory];
  }

  get actions(): AgentAction[] {
    return this.actionTracker.all;
  }

  // ── Main entry point ─────────────────────────────────────────────

  async processUserInput(
    input: string
  ): Promise<{ response: string; actions: AgentAction[] }> {
    this.context.state = "parsing";
    this.addToHistory("user", input);

    try {
      // Step 1: Parse intent locally (Ollama Qwen)
      const parsed = await parseUserInput(input);
      this.context.currentIntent = parsed;

      console.log(
        `[Agent] Intent: ${parsed.intent.intent} ` +
          `(confidence: ${parsed.intent.confidence})`
      );

      // Step 2: High confidence → execute
      if (parsed.intent.confidence > 0.6) {
        this.context.state = "executing";
        const result = await this.executeIntent(parsed);
        this.addToHistory("assistant", result.response);
        this.context.state = "idle";
        return result;
      }

      // Step 3: Low confidence → ask for clarification
      this.context.state = "awaiting_confirmation";
      const clarification = await requestClarification(parsed);
      this.addToHistory("assistant", clarification);
      this.context.state = "idle";
      return { response: clarification, actions: this.actionTracker.all };
    } catch (error: unknown) {
      this.context.state = "error";
      const msg =
        error instanceof Error
          ? await recoverFromError(error)
          : "Something went wrong. Please try again.";
      this.context.error = msg;
      return { response: msg, actions: this.actionTracker.all };
    }
  }

  // ── Routing ──────────────────────────────────────────────────────

  private async executeIntent(
    parsed: ParsingResult
  ): Promise<{ response: string; actions: AgentAction[] }> {
    switch (parsed.intent.intent) {
      case "search_hotel":
        return handleHotelSearch(parsed, this.actionTracker);

      case "book_hotel":
        return handleHotelBooking(parsed, this.actionTracker);

      case "check_budget":
        return this.handleBudgetCheck();

      case "research_destination":
        return this.handleDestinationResearch(parsed);

      case "plan_itinerary":
        return this.handleItineraryPlanning(parsed);

      case "check_permission_status":
        return this.handlePermissionCheck();

      default:
        return {
          response:
            "I'm not sure how to help with that. Could you rephrase?",
          actions: this.actionTracker.all,
        };
    }
  }

  // ── Built-in handlers ────────────────────────────────────────────

  private async handleBudgetCheck(): Promise<{
    response: string;
    actions: AgentAction[];
  }> {
    const permission = getActivePermission();
    if (!permission) {
      return {
        response:
          "You haven't set a budget yet. Use the permission form in " +
          "the sidebar to grant spending limits.",
        actions: this.actionTracker.all,
      };
    }

    const remaining = (Number(permission.remainingBudget) / 1_000_000).toFixed(2);
    const total = (Number(permission.spendingLimit) / 1_000_000).toFixed(2);

    return {
      response:
        `You have **$${remaining} USDC** remaining out of ` +
        `**$${total} USDC** total budget.`,
      actions: this.actionTracker.all,
    };
  }

  private async handleDestinationResearch(
    _parsed: ParsingResult
  ): Promise<{ response: string; actions: AgentAction[] }> {
    return {
      response:
        `I'll research that destination for you. Please use the chat ` +
        `to tell me more about what you're looking for.`,
      actions: this.actionTracker.all,
    };
  }

  private async handleItineraryPlanning(
    parsed: ParsingResult
  ): Promise<{ response: string; actions: AgentAction[] }> {
    const dest = parsed.intent.entities.destination ?? "your destination";
    return {
      response:
        `I'll plan a detailed itinerary for ${dest}. What's your ` +
        `preferred duration and budget?`,
      actions: this.actionTracker.all,
    };
  }

  private async handlePermissionCheck(): Promise<{
    response: string;
    actions: AgentAction[];
  }> {
    const permission = getActivePermission();
    if (!permission) {
      return {
        response:
          "No active permissions found. Please grant permission using " +
          "the form in the sidebar.",
        actions: this.actionTracker.all,
      };
    }
    return {
      response:
        `✅ You have an active permission. ` +
        `Remaining budget: $${(Number(permission.remainingBudget) / 1_000_000).toFixed(2)} USDC.`,
      actions: this.actionTracker.all,
    };
  }

  /** Clear the agent's conversation memory (used in tests). */
  clearMemory(): void {
    this.context.conversationHistory = [];
    this.context.currentIntent = undefined;
    this.context.state = "idle";
  }

  // ── Helpers ──────────────────────────────────────────────────────

  private addToHistory(role: Message["role"], content: string): void {
    this.context.conversationHistory.push({
      role,
      content,
      timestamp: Date.now(),
    });
  }
}
