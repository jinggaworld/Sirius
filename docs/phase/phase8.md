# Phase 8: Agent Orchestration Core

> **Goal:** Build the central agent orchestration system that connects Ollama (parsing), Venice AI (reasoning), x402 (payments), and 1Shot (gas sponsorship) into a cohesive autonomous travel agent.

---

## 8.1 Agent Architecture

```
User Input
    │
    ▼
┌─────────────────────────────────────────────┐
│           Agent Orchestrator                 │
│  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ Intent   │─▶│ Context  │─▶│ Execution  │ │
│  │ Parser   │  │ Manager  │  │ Engine     │ │
│  └──────────┘  └──────────┘  └─────┬──────┘ │
│                                     │        │
│  ┌──────────┐  ┌──────────┐  ┌─────▼──────┐ │
│  │ Memory   │  │ Tool     │  │ Sub-Agent  │ │
│  │ Store    │  │ Registry │  │ Manager    │ │
│  └──────────┘  └──────────┘  └────────────┘ │
└─────────────────────────────────────────────┘
    │        │         │           │
    ▼        ▼         ▼           ▼
┌──────┐ ┌──────┐ ┌──────┐ ┌──────────┐
│Ollama│ │Venice│ │x402  │ │ 1Shot    │
│Parse │ │Reason│ │Pay   │ │ Relayer  │
└──────┘ └──────┘ └──────┘ └──────────┘
```

## 8.2 Core Agent Class

```typescript
// src/lib/agent/orchestrator.ts
import { parseUserInput } from "@/lib/ollama/pipeline";
import { venice } from "@/lib/venice/client";
import { relayer } from "@/lib/oneshot/relayer";
import { type ParsedIntent } from "@/lib/ollama/intent-classifier";

export type AgentState = 
  | "idle"
  | "parsing"
  | "researching"
  | "executing"
  | "awaiting_confirmation"
  | "error";

export interface AgentContext {
  sessionId: string;
  state: AgentState;
  userAddress?: string;
  smartAccountAddress?: string;
  delegationContext?: string;
  conversationHistory: Message[];
  currentIntent?: ParsedIntent;
  lastAction?: string;
  error?: string;
}

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export class SiriusAgent {
  private context: AgentContext;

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
    return this.context.conversationHistory;
  }

  /**
   * Main entry point for processing user input
   */
  async processUserInput(input: string): Promise<{
    response: string;
    actions: AgentAction[];
  }> {
    this.context.state = "parsing";
    this.addToHistory("user", input);

    try {
      // Step 1: Parse intent locally
      const parsed = await parseUserInput(input);
      this.context.currentIntent = parsed.intent;

      console.log(`[Agent] Intent: ${parsed.intent.intent} (confidence: ${parsed.intent.confidence})`);

      // Step 2: If high confidence, execute
      if (parsed.intent.confidence > 0.6) {
        const result = await this.executeIntent(parsed);
        this.addToHistory("assistant", result.response);
        return result;
      }

      // Step 3: Low confidence - ask for clarification
      const clarificationResponse = await this.requestClarification(parsed);
      this.addToHistory("assistant", clarificationResponse);
      return {
        response: clarificationResponse,
        actions: [],
      };
    } catch (error: any) {
      this.context.state = "error";
      this.context.error = error.message;
      return {
        response: `I encountered an error: ${error.message}. Please try again.`,
        actions: [],
      };
    }
  }

  /**
   * Execute a parsed intent using the appropriate tools
   */
  private async executeIntent(
    parsed: Awaited<ReturnType<typeof parseUserInput>>
  ): Promise<{ response: string; actions: AgentAction[] }> {
    const actions: AgentAction[] = [];

    switch (parsed.intent.intent) {
      case "search_hotel":
        return this.handleHotelSearch(parsed, actions);

      case "book_hotel":
        return this.handleHotelBooking(parsed, actions);

      case "check_budget":
        return this.handleBudgetCheck(actions);

      case "research_destination":
        return this.handleDestinationResearch(parsed, actions);

      case "plan_itinerary":
        return this.handleItineraryPlanning(parsed, actions);

      case "check_permission_status":
        return this.handlePermissionCheck(actions);

      default:
        return {
          response: "I'm not sure how to help with that. Could you rephrase?",
          actions: [],
        };
    }
  }

  private addToHistory(role: Message["role"], content: string): void {
    this.context.conversationHistory.push({
      role,
      content,
      timestamp: Date.now(),
    });
  }
}
```

## 8.3 Action System

```typescript
// src/lib/agent/actions.ts
export interface AgentAction {
  type: "research" | "payment" | "booking" | "verification" | "notification";
  status: "pending" | "completed" | "failed";
  description: string;
  timestamp: number;
  result?: any;
  error?: string;
}

export class ActionTracker {
  private actions: AgentAction[] = [];

  startAction(type: AgentAction["type"], description: string): string {
    const action: AgentAction = {
      type,
      status: "pending",
      description,
      timestamp: Date.now(),
    };
    this.actions.push(action);
    return description;
  }

  completeAction(description: string, result?: any): void {
    const action = this.actions.find((a) => a.description === description);
    if (action) {
      action.status = "completed";
      action.result = result;
    }
  }

  failAction(description: string, error: string): void {
    const action = this.actions.find((a) => a.description === description);
    if (action) {
      action.status = "failed";
      action.error = error;
    }
  }

  getRecentActions(count: number = 5): AgentAction[] {
    return this.actions.slice(-count);
  }

  get pendingActions(): AgentAction[] {
    return this.actions.filter((a) => a.status === "pending");
  }
}
```

## 8.4 Intent Handlers

```typescript
// src/lib/agent/handlers/hotel-search.ts
import { researchHotels } from "@/lib/venice/agent-functions";
import { relayer } from "@/lib/oneshot/relayer";
import { type AgentAction } from "../actions";

export async function handleHotelSearch(
  parsed: any,
  actions: AgentAction[]
): Promise<{ response: string; actions: AgentAction[] }> {
  const destination = parsed.intent.entities.destination;
  const budget = parsed.intent.entities.budget;
  const checkIn = parsed.intent.entities.checkIn;

  actions.push({
    type: "research",
    status: "pending",
    description: `Searching hotels in ${destination}`,
    timestamp: Date.now(),
  });

  try {
    const results = await researchHotels({
      destination,
      checkIn: checkIn ?? "next week",
      checkOut: parsed.intent.entities.checkOut ?? "next week + 3 days",
      maxBudgetPerNight: budget ?? 200,
      preferences: parsed.intent.entities.preferences ?? [],
    });

    actions[actions.length - 1].status = "completed";
    actions[actions.length - 1].result = results;

    const recommendations = results.recommendations ?? [];
    let response = `I found ${recommendations.length} options in ${destination}:\n\n`;

    recommendations.forEach((hotel: any, i: number) => {
      response += `${i + 1}. **${hotel.name}**\n`;
      response += `   💰 $${hotel.pricePerNight}/night\n`;
      response += `   ⭐ ${hotel.rating}/10\n`;
      response += `   📍 ${hotel.location}\n`;
      response += `   🏷️ ${hotel.keyAmenities?.slice(0, 3).join(", ")}\n\n`;
    });

    response += `Total estimated cost: $${results.totalEstimatedCost}\n`;
    response += "Would you like me to book any of these options?";

    return { response, actions };
  } catch (error: any) {
    actions[actions.length - 1].status = "failed";
    actions[actions.length - 1].error = error.message;
    return {
      response: `I couldn't search hotels: ${error.message}. Please check your permissions and budget.`,
      actions,
    };
  }
}
```

```typescript
// src/lib/agent/handlers/booking.ts
export async function handleHotelBooking(
  parsed: any,
  actions: AgentAction[]
): Promise<{ response: string; actions: AgentAction[] }> {
  const permission = getActivePermission();
  if (!permission) {
    return {
      response: "⚠️ You haven't authorized me to make payments. Please grant permission first.",
      actions,
    };
  }

  actions.push({
    type: "payment",
    status: "pending",
    description: "Processing booking payment",
    timestamp: Date.now(),
  });

  try {
    // 1. Verify the booking
    actions.push({
      type: "verification",
      status: "completed",
      description: "Booking verified",
      timestamp: Date.now(),
    });

    // 2. Process payment via x402 + 1Shot
    const txIdentifier = await relayer.sendTransaction({
      chainId: 8453,
      context: permission.context,
      transaction: {
        to: "0x...", // Hotel booking contract
        data: "0x...", // ABI-encoded booking data
      },
    });

    const receipt = await relayer.waitForTransaction(txIdentifier);

    if (receipt.status === "confirmed") {
      actions[0].status = "completed";
      return {
        response: `✅ Booking confirmed! Transaction: ${receipt.transactionHash}\nYour hotel is booked. Enjoy your stay!`,
        actions,
      };
    } else {
      throw new Error(receipt.error ?? "Booking transaction failed");
    }
  } catch (error: any) {
    actions[0].status = "failed";
    return {
      response: `❌ Booking failed: ${error.message}`,
      actions,
    };
  }
}
```

## 8.5 Clarification Handler

```typescript
// src/lib/agent/clarification.ts
import { venice } from "@/lib/venice/client";

export async function requestClarification(parsed: any): Promise<string> {
  const missingFields: string[] = [];

  switch (parsed.intent.intent) {
    case "search_hotel":
      if (!parsed.intent.entities.destination) missingFields.push("destination");
      if (!parsed.intent.entities.budget) missingFields.push("budget");
      if (!parsed.intent.entities.checkIn) missingFields.push("check-in date");
      break;
    case "book_hotel":
      if (!parsed.intent.entities.bookingId && !parsed.intent.entities.destination)
        missingFields.push("which hotel to book");
      break;
  }

  if (missingFields.length > 0) {
    return `I need a few more details to help you:\n- ${missingFields.join("\n- ")}\n\nCould you please provide them?`;
  }

  return "I'm not sure I understood. Could you rephrase your request?\n\nExample: 'Carikan hotel di Bali tanggal 20 Juli, budget $50 per malam'";
}
```

## 8.6 Agent Chat UI

```tsx
// src/components/chat/AgentChat.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { SiriusAgent } from "@/lib/agent/orchestrator";
import { PermissionGuard } from "@/components/delegation/PermissionGuard";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export function AgentChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [agent] = useState(() => new SiriusAgent(crypto.randomUUID()));
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return;

    const userMessage = input.trim();
    setInput("");
    setIsProcessing(true);

    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage, timestamp: Date.now() },
    ]);

    const result = await agent.processUserInput(userMessage);

    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: result.response,
        timestamp: Date.now(),
      },
    ]);

    setIsProcessing(false);
  };

  return (
    <div className="flex flex-col h-[600px] border rounded-xl">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-muted-foreground py-8">
            <p className="text-lg mb-2">👋 Hi! I'm Sirius, your AI travel agent.</p>
            <p>Tell me where you want to go and I'll handle the rest!</p>
            <p className="text-sm mt-2">
              Example: "Carikan hotel di Bali tanggal 20 Juli, budget $50 per malam"
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              <p className="text-xs opacity-50 mt-1">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </p>
            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-lg p-3">
              <span className="animate-pulse">Thinking...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="border-t p-4">
        <PermissionGuard />
        <div className="flex gap-2 mt-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask me to plan your trip..."
            className="flex-1 rounded-md border p-2"
            disabled={isProcessing}
          />
          <button
            onClick={handleSend}
            disabled={isProcessing || !input.trim()}
            className="rounded-md bg-primary px-4 text-white disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
```

## 8.7 Agent Memory & Context

```typescript
// src/lib/agent/memory.ts
interface MemoryEntry {
  key: string;
  value: any;
  timestamp: number;
  ttl: number; // Time to live in ms
}

class AgentMemory {
  private store: Map<string, MemoryEntry> = new Map();

  set(key: string, value: any, ttlMs: number = 3600_000): void {
    this.store.set(key, {
      key,
      value,
      timestamp: Date.now(),
      ttl: ttlMs,
    });
  }

  get(key: string): any | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  /** Remember important facts from conversation */
  rememberFact(fact: string, context: string): void {
    const facts = this.get("conversation_facts") ?? [];
    facts.push({ fact, context, timestamp: Date.now() });
    this.set("conversation_facts", facts);
  }

  /** Get conversation summary for context window */
  getConversationSummary(): string {
    const facts = this.get("conversation_facts") ?? [];
    return facts
      .slice(-10)
      .map((f: any) => `- ${f.fact}`)
      .join("\n");
  }
}

export const agentMemory = new AgentMemory();
```

## 8.8 Error Recovery

```typescript
// src/lib/agent/recovery.ts
export async function recoverFromError(
  error: Error,
  context: any
): Promise<string> {
  const errorType = error.constructor.name;

  switch (errorType) {
    case "OneShotError":
      return "The payment relayer is unavailable. Please try again in a few minutes.";
    case "X402PaymentError":
      return "There was a payment processing issue. Check your delegation budget.";
    case "SmartAccountError":
      return "Your smart account is not deployed yet. Please connect your wallet first.";
    default:
      return `I encountered an unexpected issue: ${error.message}. Please try again.`;
  }
}
```

## 8.9 Deliverables Checklist

- [ ] SiriusAgent class with full action pipeline
- [ ] Intent classification routes to correct handler
- [ ] Hotel search handler with Venice AI research
- [ ] Hotel booking handler with x402 + 1Shot payment
- [ ] Budget check handler
- [ ] Clarification requests for low-confidence inputs
- [ ] Agent memory with fact retention
- [ ] Chat UI with message history
- [ ] Error recovery and graceful fallbacks
- [ ] Action tracking and status reporting

---

**Next Phase:** [Phase 9 - Travel Booking Workflow Implementation](phase9.md)
