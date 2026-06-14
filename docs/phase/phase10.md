# Phase 10: Testing, Deployment & Security Hardening

> **Goal:** Comprehensive testing, security auditing, performance optimization, and deployment preparation for the Sirius AI Travel Agent.

---

## 10.1 Testing Strategy

```
Testing Pyramid for Sirius:

        ┌─────────┐
        │  E2E    │  ← Full workflow: user input → on-chain booking
        │  Tests  │
       ┌┴─────────┴┐
       │ Integration│  ← Component interactions: Agent + Venice + Relayer
       │   Tests    │
      ┌┴───────────┴┐
      │  Unit Tests  │  ← Individual functions: parsers, clients, handlers
      └─────────────┘
```

## 10.2 Unit Tests

```typescript
// tests/unit/intent-parser.test.ts
import { describe, it, expect } from "vitest";
import { classifyIntent } from "@/lib/ollama/intent-classifier";

describe("Intent Parser", () => {
  it("should classify hotel search intent", async () => {
    const result = await classifyIntent(
      "Carikan hotel di Bali tanggal 20 Juli, budget $50/malam"
    );
    expect(result.intent).toBe("search_hotel");
    expect(result.confidence).toBeGreaterThan(0.7);
    expect(result.entities.destination).toBeDefined();
    expect(result.entities.budget).toBeDefined();
  });

  it("should handle English input", async () => {
    const result = await classifyIntent(
      "Find hotels in Tokyo under $100 per night"
    );
    expect(result.intent).toBe("search_hotel");
    expect(result.entities.destination?.toLowerCase()).toBe("tokyo");
  });

  it("should detect budget check intent", async () => {
    const result = await classifyIntent("Cek sisa budget saya");
    expect(result.intent).toBe("check_budget");
  });

  it("should return low confidence for unclear input", async () => {
    const result = await classifyIntent("Halo");
    expect(result.confidence).toBeLessThan(0.5);
  });
});
```

```typescript
// tests/unit/x402-client.test.ts
import { describe, it, expect } from "vitest";
import { createX402Client } from "@/lib/x402/client";

describe("x402 Client", () => {
  it("should create client with delegation provider", () => {
    const mockSmartAccount = {
      address: "0x123",
      // ... mock methods
    };
    const client = createX402Client(mockSmartAccount);
    expect(client.fetch).toBeDefined();
    expect(client.coreClient).toBeDefined();
  });
});
```

```typescript
// tests/unit/permissions.test.ts
import { describe, it, expect } from "vitest";
import { createBasePermissionRequest } from "@/lib/delegation/permissions";

describe("Permission Requests", () => {
  it("should create valid permission request", () => {
    const request = createBasePermissionRequest(
      "0xuser",
      "0xagent",
      "50000000", // 50 USDC
      30
    );

    expect(request.from).toBe("0xuser");
    expect(request.to).toBe("0xagent");
    expect(request.permissions[0].data.amount).toBe("50000000");
    expect(request.rules[0].data.expiry).toBeGreaterThan(
      Math.floor(Date.now() / 1000)
    );
  });
});
```

## 10.3 Integration Tests

```typescript
// tests/integration/agent-workflow.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { SiriusAgent } from "@/lib/agent/orchestrator";

describe("Agent Workflow Integration", () => {
  let agent: SiriusAgent;

  beforeAll(() => {
    agent = new SiriusAgent("test-session");
  });

  it("should process simple travel request end-to-end", async () => {
    const result = await agent.processUserInput(
      "Carikan hotel di Bali, budget $50 per malam"
    );

    expect(result.response).toBeTruthy();
    expect(result.actions.length).toBeGreaterThan(0);
    expect(agent.state).not.toBe("error");
  });

  it("should handle multiple conversation turns", async () => {
    await agent.processUserInput("Saya mau ke Jepang");
    const result = await agent.processUserInput("Budget $100 per hari");
    expect(result.response).toBeTruthy();
  });

  it("should ask clarification for ambiguous requests", async () => {
    const result = await agent.processUserInput("Book hotel");
    expect(result.response.toLowerCase()).toContain("details");
  });
});
```

## 10.4 Security Audit Checklist

### Smart Contract Security

- [ ] **Reentrancy:** All `transferFrom` calls follow checks-effects-interactions pattern
- [ ] **Access Control:** Only owner can set hotel prices; only delegation manager can execute
- [ ] **Integer Overflow:** Using Solidity 0.8+ built-in overflow checks
- [ ] **Authorization:** Verify delegation context on-chain before processing
- [ ] **Gas Limits:** Functions stay within reasonable gas bounds
- [ ] **Emergency Stop:** Circuit breaker pattern for pause functionality

### Off-Chain Security

- [ ] **API Key Protection:** Venice API key server-side only, never in client bundle
- [ ] **Delegation Validation:** Validate delegation expiry before every transaction
- [ ] **Budget Enforcement:** Double-check remaining budget before payment
- [ ] **Rate Limiting:** Implement rate limiting on API routes
- [ ] **Input Sanitization:** Sanitize all user inputs before LLM processing
- [ ] **HTTPS:** All API calls use HTTPS
- [ ] **CORS:** Restrict CORS to known origins
- [ ] **Environment Variables:** All secrets in `.env.local`, never committed

### x402 & Payment Security

- [ ] **Double Payment Protection:** Check `bookings` mapping before processing
- [ ] **Spending Limits:** Enforced both off-chain (agent) and on-chain (delegation)
- [ ] **Delegation Expiry:** Never use expired delegations
- [ ] **Min/Max Amounts:** Enforce reasonable payment bounds
- [ ] **Transaction Monitoring:** Alert on unusual spending patterns

## 10.5 Performance Optimization

```typescript
// src/lib/agent/performance.ts
import { performance } from "perf_hooks";

export class AgentPerformanceMonitor {
  private metrics: Map<string, number[]> = new Map();

  startTimer(label: string): () => void {
    const start = performance.now();
    return () => {
      const duration = performance.now() - start;
      const existing = this.metrics.get(label) ?? [];
      existing.push(duration);
      this.metrics.set(label, existing.slice(-100)); // Keep last 100
    };
  }

  getAverageTime(label: string): number {
    const times = this.metrics.get(label);
    if (!times || times.length === 0) return 0;
    return times.reduce((a, b) => a + b, 0) / times.length;
  }

  getReport(): Record<string, { avg: number; count: number; max: number }> {
    const report: Record<string, any> = {};
    for (const [label, times] of this.metrics) {
      report[label] = {
        avg: this.getAverageTime(label),
        count: times.length,
        max: Math.max(...times),
      };
    }
    return report;
  }
}

export const perfMonitor = new AgentPerformanceMonitor();
```

### Optimization Targets

| Metric | Target | Current Estimate |
|--------|--------|-----------------|
| Intent parsing | < 500ms | ~200ms (Qwen 3B) |
| Venice AI response | < 5s | ~3s typical |
| Transaction submission | < 2s | ~1s (1Shot) |
| Transaction confirmation | < 30s | ~15s (Base) |
| Full booking flow | < 60s | ~30s ideal |

## 10.6 Deployment Guide

### Local Development

```bash
# 1. Start local dependencies
ollama serve                          # Local LLM
pnpm dev                              # Next.js dev server

# 2. Start local testnet (optional)
anvil --fork-url https://base-mainnet...  # For testing

# 3. Run tests
pnpm test                             # Unit + integration tests
pnpm test:e2e                         # E2E tests

# 4. Build for production
pnpm build
pnpm start
```

### Production Deployment (Vercel)

```bash
# 1. Deploy smart contracts to Base mainnet
forge script script/Deploy.s.sol --rpc-url base --broadcast

# 2. Set environment variables in Vercel
vercel env add VENICE_API_KEY
vercel env add ONESHOT_RELAYER_URL
vercel env add NEXT_PUBLIC_BOOKING_CONTRACT

# 3. Deploy Next.js app
vercel --prod

# 4. Configure domain and SSL
vercel domains add sirius-travel.app
```

### Environment Variables (Production)

```env
# Required
VENICE_API_KEY=prod_key_here
ONESHOT_RELAYER_URL=https://relayer.1shotapi.com/relayers

# Smart Contracts (Base Mainnet)
NEXT_PUBLIC_BOOKING_CONTRACT=0x...
NEXT_PUBLIC_USDC_CONTRACT=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913

# Ollama (optional in prod - can use Venice AI as fallback)
OLLAMA_HOST=http://localhost:11434

# App
NEXT_PUBLIC_APP_URL=https://sirius-travel.app
NEXT_PUBLIC_CHAIN_ID=8453
```

## 10.7 Monitoring & Observability

```typescript
// src/lib/monitoring.ts
interface AgentEvent {
  type: "parsing" | "research" | "payment" | "booking" | "error";
  timestamp: number;
  duration: number;
  success: boolean;
  details: Record<string, any>;
}

class MonitoringService {
  private events: AgentEvent[] = [];
  private subscribers: Array<(event: AgentEvent) => void> = [];

  logEvent(event: Omit<AgentEvent, "timestamp">): void {
    const fullEvent: AgentEvent = {
      ...event,
      timestamp: Date.now(),
    };
    this.events.push(fullEvent);
    this.subscribers.forEach((fn) => fn(fullEvent));

    // Log to console in development
    if (process.env.NODE_ENV === "development") {
      console.log(`[${event.type}] ${event.success ? "✅" : "❌"} ${event.duration}ms`);
    }
  }

  subscribe(fn: (event: AgentEvent) => void): () => void {
    this.subscribers.push(fn);
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== fn);
    };
  }

  getRecentErrors(count: number = 10): AgentEvent[] {
    return this.events
      .filter((e) => !e.success)
      .slice(-count);
  }

  getMetrics(): {
    totalBookings: number;
    successRate: number;
    avgResponseTime: number;
  } {
    const completed = this.events.filter((e) => e.type === "booking");
    return {
      totalBookings: completed.length,
      successRate:
        completed.length > 0
          ? completed.filter((e) => e.success).length / completed.length
          : 0,
      avgResponseTime:
        this.events.length > 0
          ? this.events.reduce((s, e) => s + e.duration, 0) /
            this.events.length
          : 0,
    };
  }
}

export const monitoring = new MonitoringService();
```

## 10.8 Testing Checklist

### Pre-Launch Testing

- [ ] All unit tests pass
- [ ] Integration tests pass with mock components
- [ ] Manual E2E test: Complete booking flow on Base Sepolia
- [ ] Test with $0 budget → correct error message
- [ ] Test with expired delegation → request re-authorization
- [ ] Test offline Ollama → Venice AI fallback works
- [ ] Test rapid consecutive bookings → rate limiting works
- [ ] Test wallet disconnect mid-booking → graceful error
- [ ] Test large budget → booking processes correctly
- [ ] Test invalid destination → helpful error message

### Test Script

```bash
#!/bin/bash
# tests/run-all.sh

echo "=== Sirius Test Suite ==="

echo "1. Unit Tests"
pnpm vitest run tests/unit/
if [ $? -ne 0 ]; then exit 1; fi

echo "2. Integration Tests"
pnpm vitest run tests/integration/
if [ $? -ne 0 ]; then exit 1; fi

echo "3. TypeScript Compilation"
pnpm tsc --noEmit
if [ $? -ne 0 ]; then exit 1; fi

echo "4. Lint"
pnpm next lint
if [ $? -ne 0 ]; then exit 1; fi

echo "5. Build"
pnpm build
if [ $? -ne 0 ]; then exit 1; fi

echo "✅ All tests passed!"
```

## 10.9 Hackathon Submission Checklist

### Required Deliverables

- [ ] **GitHub Repository** with complete source code
- [ ] **README.md** with:
  - Project description and concept
  - Architecture diagram
  - Setup instructions
  - Demo video link
  - Technology stack
- [ ] **Live Demo** (Vercel or similar)
- [ ] **Smart Contract** deployed on Base Sepolia/Mainnet
- [ ] **Demo Video** (2-3 minutes):
  - Show wallet connection
  - Permission grant flow
  - Natural language booking request
  - Autonomous payment execution
  - Transaction confirmation

### Track-Specific Requirements

**Best x402 + ERC-7710 Track:**
- [ ] x402 payment flow demonstrated with ERC-7710 delegations
- [ ] User grants one-time permission with spending limit
- [ ] Agent pays for services without per-transaction approval
- [ ] On-chain delegation verification

**Bonus: Venice AI Integration:**
- [ ] Venice AI used for travel research with web search
- [ ] Venice AI's x402 payment support utilized
- [ ] Structured output extraction from Venice responses

## 10.10 Final Architecture Summary

```
┌──────────────────────────────────────────────────────────────┐
│                    User Interface (Next.js)                   │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌────────────┐  │
│  │  Chat    │  │  Wallet  │  │  Permission│  │  Booking   │  │
│  │  Window  │  │  Connect │  │  Status    │  │  Results   │  │
│  └────┬─────┘  └────┬─────┘  └─────┬─────┘  └─────┬──────┘  │
└───────┼──────────────┼──────────────┼──────────────┼─────────┘
        │              │              │              │
┌───────▼──────────────▼──────────────▼──────────────▼─────────┐
│                  Agent Orchestrator Layer                     │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │  Intent Parser  →  Context Manager  →  Action Executor   │ │
│  │  (Ollama/Qwen)      (Memory)           (Tool Router)     │ │
│  └──────────────────────────────────────────────────────────┘ │
└───────┬──────────────────┬──────────────────┬─────────────────┘
        │                  │                  │
┌───────▼──────┐  ┌───────▼──────┐  ┌───────▼──────────┐
│  AI Layer    │  │  Payment     │  │  Blockchain      │
│              │  │  Layer       │  │  Layer           │
│  ┌────────┐  │  │  ┌────────┐ │  │  ┌────────────┐  │
│  │Venice  │  │  │  │ x402   │ │  │  │MetaMask    │  │
│  │AI      │  │  │  │Client  │ │  │  │Smart       │  │
│  │(Reason)│  │  │  └───┬────┘ │  │  │Account     │  │
│  ├────────┤  │  │  ┌───▼────┐ │  │  ├────────────┤  │
│  │Ollama  │  │  │  │ 1Shot  │ │  │  │ERC-7710    │  │
│  │Qwen 3B │  │  │  │Relayer │ │  │  │Delegation  │  │
│  │(Parse) │  │  │  └────────┘ │  │  ├────────────┤  │
│  └────────┘  │  │             │  │  │ERC-7715    │  │
│              │  │             │  │  │Permissions │  │
│              │  │             │  │  └────────────┘  │
└──────────────┘  └─────────────┘  └──────────────────┘
```

## 10.11 Deliverables Checklist (Final)

- [ ] All unit tests pass
- [ ] Integration tests pass
- [ ] E2E booking flow works end-to-end
- [ ] Security audit completed
- [ ] Performance targets met
- [ ] Contracts deployed on Base Sepolia
- [ ] App deployed on Vercel
- [ ] Demo video recorded
- [ ] README and documentation complete
- [ ] Hackathon submission ready 🚀

---

**Congratulations!** You've completed all 10 phases of the Sirius AI Travel Agent. You now have a fully functional autonomous travel booking agent powered by MetaMask Smart Accounts, x402 micropayments, 1Shot gas sponsorship, and Venice AI reasoning.

Good luck at the hackathon! 🌌✨
