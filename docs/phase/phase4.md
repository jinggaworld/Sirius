# Phase 4: x402 Micropayment Integration

> **Goal:** Implement the x402 payment protocol so the Sirius agent can automatically pay for API services (Venice AI, booking APIs, etc.) using pre-authorized ERC-7710 delegations without requiring per-request user approval.

---

## 4.1 x402 Protocol Overview

**x402** is an open payment protocol that repurposes HTTP 402 "Payment Required" for machine-to-machine micropayments:

```
Agent ──GET /api/hotels──▶ Provider
      ◀──402 Payment─────┤
      │   Required        │
Agent ──POST payment─────▶ Provider
      │   (delegation)   │
      ◀──200 OK + Data───┤
```

**Key Benefits:**
- No API keys needed
- No pre-funded accounts
- Automated per-request payments
- Uses existing ERC-7710 delegation infrastructure

## 4.2 x402 Client Setup

```typescript
// src/lib/x402/client.ts
import { x402Client, x402HTTPClient } from "@x402/core/client";
import { x402Erc7710Client } from "@metamask/x402";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createx402DelegationProvider } from "@metamask/smart-accounts-kit/experimental";

export function createX402Client(smartAccount: any) {
  // Create delegation provider from smart account
  const delegationProvider = createx402DelegationProvider({
    account: smartAccount,
    // Optional: restrict which delegations to use
    delegationFilter: (delegation: any) => {
      // Only use delegations with sufficient balance
      return delegation.remainingAmount > 0n;
    },
  });

  // Create ERC-7710 client for x402
  const erc7710Client = new x402Erc7710Client({
    delegationProvider,
  });

  // Register for all EVM networks
  const coreClient = new x402Client().register("eip155:*", erc7710Client);
  const httpClient = new x402HTTPClient(coreClient);

  // Create payment-aware fetch
  const fetchWithPayment = wrapFetchWithPayment(fetch, httpClient);

  return {
    fetch: fetchWithPayment,
    coreClient,
    httpClient,
  };
}
```

## 4.3 Venice AI x402 Integration

Venice AI supports x402 for pay-per-request inference using USDC on Base:

```typescript
// src/lib/venice/x402-client.ts
import { createX402Client } from "@/lib/x402/client";
import { VENICE_CONFIG } from "./config";

export class VeniceX402Client {
  private x402Fetch: typeof fetch;
  private baseUrl: string;

  constructor(smartAccount: any) {
    const x402 = createX402Client(smartAccount);
    this.x402Fetch = x402.fetch;
    this.baseUrl = VENICE_CONFIG.baseUrl;
  }

  async chatCompletion(params: {
    model: string;
    messages: Array<{ role: string; content: string }>;
    temperature?: number;
    maxTokens?: number;
  }) {
    const response = await this.x402Fetch(
      `${this.baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // x402 will automatically handle:
          // - 402 response detection
          // - Payment with ERC-7710 delegation
          // - Retry after payment
        },
        body: JSON.stringify({
          model: params.model,
          messages: params.messages,
          temperature: params.temperature ?? 0.7,
          max_tokens: params.maxTokens ?? 1024,
          venice_parameters: {
            enable_web_search: true, // Enable real-time search
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Venice API error: ${response.status}`);
    }

    return response.json();
  }
}
```

## 4.4 Custom x402 API Endpoint Handler

For services that don't natively support x402, we can wrap them:

```typescript
// src/app/api/x402/proxy/route.ts
import { NextRequest, NextResponse } from "next/server";

/**
 * Proxy endpoint that wraps external APIs with x402 payment.
 * The agent calls this endpoint, which:
 * 1. Receives the x402 delegation
 * 2. Validates it on-chain
 * 3. Forwards to the external API
 * 4. Deducts from user's delegation budget
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { delegationContext, apiEndpoint, apiParams } = body;

    // 1. Validate delegation on-chain
    const isValid = await validateDelegation(delegationContext);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid or expired delegation" },
        { status: 402 }
      );
    }

    // 2. Estimate & deduct cost
    const cost = estimateApiCost(apiEndpoint, apiParams);
    await deductFromDelegation(delegationContext, cost);

    // 3. Forward to external API (with API key on server side)
    const externalResponse = await fetch(apiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.BOOKING_API_KEY}`,
      },
      body: JSON.stringify(apiParams),
    });

    const data = await externalResponse.json();

    return NextResponse.json({
      success: true,
      data,
      cost,
      remainingBudget: await getRemainingBudget(delegationContext),
    });
  } catch (error) {
    return NextResponse.json({ error: "Proxy error" }, { status: 500 });
  }
}
```

## 4.5 Recurring Payments Configuration

For ongoing subscriptions (e.g., continuous travel monitoring):

```typescript
// src/lib/x402/recurring.ts
import { type Address } from "viem";

export interface RecurringPaymentConfig {
  merchant: Address;
  token: Address;
  amount: bigint;
  interval: number; // seconds between payments
  maxPayments: number;
  startTime: number;
}

export async function setupRecurringPayment(
  config: RecurringPaymentConfig
): Promise<string> {
  // Create a delegation that allows recurring withdrawals
  const totalAmount = config.amount * BigInt(config.maxPayments);

  const permission = await window.ethereum!.request({
    method: "wallet_requestExecutionPermissions",
    params: [
      {
        type: "recurring-allowance",
        data: {
          merchant: config.merchant,
          token: config.token,
          amount: config.amount.toString(),
          total: totalAmount.toString(),
          interval: config.interval,
          maxPayments: config.maxPayments,
        },
      },
    ],
  });

  return permission.context;
}
```

## 4.6 Payment Tracking & Budget Management

```typescript
// src/lib/x402/tracker.ts
interface PaymentRecord {
  timestamp: number;
  amount: bigint;
  service: string;
  transactionHash: string;
  status: "pending" | "confirmed" | "failed";
}

class PaymentTracker {
  private payments: PaymentRecord[] = [];

  async recordPayment(
    amount: bigint,
    service: string,
    txHash: string
  ): Promise<void> {
    this.payments.push({
      timestamp: Date.now(),
      amount,
      service,
      transactionHash: txHash,
      status: "pending",
    });
    this.persist();
  }

  getDailySpend(): bigint {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.payments
      .filter((p) => p.timestamp >= today.getTime() && p.status === "confirmed")
      .reduce((sum, p) => sum + p.amount, 0n);
  }

  getTotalSpend(): bigint {
    return this.payments
      .filter((p) => p.status === "confirmed")
      .reduce((sum, p) => sum + p.amount, 0n);
  }

  private persist(): void {
    localStorage.setItem("x402_payments", JSON.stringify(this.payments));
  }
}

export const paymentTracker = new PaymentTracker();
```

## 4.7 x402 Error Handling

```typescript
// src/lib/x402/errors.ts
export class X402PaymentError extends Error {
  constructor(
    message: string,
    public code: "INSUFFICIENT_BUDGET" | "DELEGATION_EXPIRED" | 
                 "PAYMENT_FAILED" | "SERVICE_UNAVAILABLE"
  ) {
    super(message);
    this.name = "X402PaymentError";
  }
}

export function handleX402Error(error: any): string {
  if (error?.status === 402) {
    return "⚠️ Payment required. Ensuring delegation has sufficient funds...";
  }
  if (error?.code === "INSUFFICIENT_BUDGET") {
    return "❌ Insufficient budget. Please top up your permission limit.";
  }
  return `❌ Payment error: ${error?.message ?? "Unknown error"}`;
}
```

## 4.8 Testing x402 Payments

```bash
# 1. Setup test environment
# 2. Create delegation with small USDC limit on Base Sepolia
# 3. Make a request to a x402-enabled endpoint
# 4. Verify 402 response triggers automatic payment
# 5. Confirm payment is recorded on-chain
# 6. Check delegation balance decreased
```

## 4.9 x402 Flow Diagram

```
┌─────────┐    ┌───────────┐    ┌──────────┐    ┌─────────┐
│  Agent   │    │  x402     │    │  Venice  │    │  On-    │
│  (Sirius)│    │  Client   │    │  AI API  │    │  Chain  │
└────┬─────┘    └─────┬─────┘    └────┬─────┘    └────┬────┘
     │                │                │               │
     │── GET /chat────▶                │               │
     │                │── GET─────────▶│               │
     │                │◀─ 402 Payment ─┤               │
     │                │   Required     │               │
     │                │                │               │
     │◀─ 402 Error────┤                │               │
     │                │                │               │
     │── Submit───────▶│               │               │
     │   Delegation   │── redeem──────▶│               │
     │                │   Delegation   │── transfer ───▶│
     │                │                │   USDC        │
     │                │◀──── 200 OK ───┤               │
     │◀── Response────┤                │               │
     │                │                │               │
```

## 4.10 Deliverables Checklist

- [ ] x402 client configured with ERC-7710 delegation provider
- [ ] `fetchWithPayment` wrapper intercepts 402 responses
- [ ] Venice AI calls work with x402 payment flow
- [ ] Custom x402 proxy endpoint for non-x402 APIs
- [ ] Recurring payment setup for subscriptions
- [ ] Payment tracking with daily/monthly totals
- [ ] Budget enforcement (can't exceed delegation limit)
- [ ] Error handling for failed payments

---

**Next Phase:** [Phase 5 - 1Shot API Relayer Integration (EIP-7710)](phase5.md)
