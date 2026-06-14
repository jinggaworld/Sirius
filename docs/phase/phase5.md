# Phase 5: 1Shot API Relayer Integration (EIP-7710)

> **Goal:** Integrate the 1Shot API permissionless gas relayer so the Sirius agent can sponsor gas fees for user transactions using EIP-7710 delegation, enabling gasless user experiences.

---

## 5.1 1Shot API Overview

**1Shot API** provides a permissionless, non-custodial gas abstraction relayer:

- **No API keys required** — truly permissionless
- **EIP-7710 native** — works directly with MetaMask Smart Accounts
- **Gas sponsorship** — pay gas in USDC/USDT on any network
- **Atomic operations** — Upgrade + Transact in one step
- **Transparent pricing** — $0.01 flat or 20% premium on network gas

### Architecture

```
┌──────────┐     ┌──────────────┐     ┌───────────┐
│  Sirius  │────▶│  1Shot API   │────▶│  Base /   │
│  Agent   │     │  Relayer     │     │  Ethereum │
└──────────┘     └──────────────┘     └───────────┘
     │                  │                    │
     │    EIP-7710      │   UserOp with      │
     │    Delegation    │   sponsored gas    │
     └──────────────────┘                    │
         Context                             │
                                             ▼
                                     ┌───────────┐
                                     │  Booking  │
                                     │  Contract │
                                     └───────────┘
```

## 5.2 1Shot Relayer Client

```typescript
// src/lib/oneshot/relayer.ts
import { type Address, type Hex } from "viem";

export interface FeeData {
  gasPrice: string;
  sponsorshipFee: string;
  estimatedTotalGas: string;
  currency: "USDC" | "ETH";
}

export interface TransactionParams {
  chainId: number;
  context: string; // EIP-7710 delegation context
  transaction: {
    to: Address;
    data: Hex;
    value?: string;
  };
}

export interface TransactionStatus {
  status: "pending" | "confirmed" | "failed";
  transactionHash: `0x${string}` | null;
  blockNumber: number | null;
  error?: string;
}

class OneShotRelayer {
  private baseUrl: string;

  constructor() {
    this.baseUrl =
      process.env.ONESHOT_RELAYER_URL ??
      "https://relayer.1shotapi.com/relayers";
  }

  /**
   * Get current fee data for gas sponsorship estimation
   */
  async getFeeData(chainId: number): Promise<FeeData> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_getFeeData",
        params: [{ chainId }],
      }),
    });

    const data = await response.json();
    return data.result;
  }

  /**
   * Send an EIP-7710 delegated transaction via the relayer
   */
  async sendTransaction(params: TransactionParams): Promise<string> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_send7710Transaction",
        params: [params],
      }),
    });

    const data = await response.json();

    if (data.error) {
      throw new OneShotError(
        data.error.message ?? "Transaction submission failed",
        data.error.code
      );
    }

    return data.result; // Returns transaction identifier for status polling
  }

  /**
   * Poll for transaction status
   */
  async getStatus(
    txIdentifier: string
  ): Promise<TransactionStatus> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_getStatus",
        params: [{ identifier: txIdentifier }],
      }),
    });

    const data = await response.json();
    return data.result;
  }

  /**
   * Wait for transaction confirmation
   */
  async waitForTransaction(
    txIdentifier: string,
    maxWaitMs: number = 60_000
  ): Promise<TransactionStatus> {
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitMs) {
      const status = await this.getStatus(txIdentifier);

      if (status.status === "confirmed" || status.status === "failed") {
        return status;
      }

      // Wait 2 seconds before polling again
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    throw new OneShotError("Transaction wait timeout", "TIMEOUT");
  }
}

export const relayer = new OneShotRelayer();
```

## 5.3 1Shot Error Handling

```typescript
// src/lib/oneshot/errors.ts
export class OneShotError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message);
    this.name = "OneShotError";
  }
}

export function getOneShotErrorMessage(error: OneShotError): string {
  const messages: Record<string, string> = {
    TIMEOUT: "Transaction is taking longer than expected. Check back later.",
    INVALID_CONTEXT: "The permission context is invalid or expired.",
    INSUFFICIENT_FUNDS: "Insufficient funds for gas sponsorship.",
    NETWORK_ERROR: "Network error. Please try again.",
    RATE_LIMITED: "Too many requests. Please wait and retry.",
  };

  return messages[error.code] ?? `Relayer error: ${error.message}`;
}
```

## 5.4 Booking Payment Integration

Combine delegation + 1Shot relayer for automated booking payments:

```typescript
// src/lib/oneshot/booking-payment.ts
import { relayer } from "./relayer";
import { type Address } from "viem";
import { base } from "viem/chains";
import { getActivePermission } from "@/lib/delegation/storage";

export interface BookingPaymentParams {
  hotelContract: Address;
  bookingData: string; // ABI-encoded booking parameters
  amount: string; // Payment amount in USDC (wei)
}

export async function payForBooking(params: BookingPaymentParams) {
  const permission = getActivePermission();
  if (!permission) {
    throw new Error("No active delegation permission found");
  }

  // Check budget
  const amount = BigInt(params.amount);
  if (amount > BigInt(permission.remainingBudget)) {
    throw new Error("Booking exceeds remaining budget");
  }

  // Get fee estimate
  const feeData = await relayer.getFeeData(base.id);
  console.log(`Estimated gas cost: ${feeData.estimatedTotalGas} ${feeData.currency}`);

  // Submit transaction via 1Shot relayer
  const txIdentifier = await relayer.sendTransaction({
    chainId: base.id,
    context: permission.context,
    transaction: {
      to: params.hotelContract,
      data: params.bookingData as `0x${string}`,
      value: "0",
    },
  });

  console.log(`Transaction submitted: ${txIdentifier}`);

  // Wait for confirmation
  const receipt = await relayer.waitForTransaction(txIdentifier);

  if (receipt.status === "confirmed") {
    // Update remaining budget
    const updatedRemaining =
      BigInt(permission.remainingBudget) - amount;
    permission.remainingBudget = updatedRemaining.toString();
    localStorage.setItem("sirius_permissions", JSON.stringify([permission]));
  }

  return receipt;
}
```

## 5.5 Gas Sponsorship UI

```tsx
// src/components/payment/GasSponsorshipStatus.tsx
"use client";

import { useState, useEffect } from "react";
import { relayer } from "@/lib/oneshot/relayer";

export function GasSponsorshipStatus() {
  const [feeData, setFeeData] = useState<{
    gasPrice: string;
    sponsorshipFee: string;
  } | null>(null);

  useEffect(() => {
    const fetchFees = async () => {
      try {
        const data = await relayer.getFeeData(8453); // Base
        setFeeData({
          gasPrice: data.gasPrice,
          sponsorshipFee: data.sponsorshipFee,
        });
      } catch (err) {
        console.error("Failed to fetch fee data:", err);
      }
    };

    fetchFees();
    const interval = setInterval(fetchFees, 30_000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="rounded-lg border bg-card p-4 text-sm">
      <h4 className="font-medium mb-2">1Shot Relayer Status</h4>
      {feeData ? (
        <div className="space-y-1 text-muted-foreground">
          <p>Gas Price: {(+feeData.gasPrice / 1e9).toFixed(2)} Gwei</p>
          <p>Sponsorship Fee: ${(+feeData.sponsorshipFee).toFixed(4)}</p>
          <p className="text-green-600">✅ Relayer connected</p>
        </div>
      ) : (
        <p className="text-yellow-600">⏳ Fetching fee data...</p>
      )}
    </div>
  );
}
```

## 5.6 Integration with Agent Flow

```typescript
// src/lib/oneshot/agent-integration.ts
import { relayer } from "./relayer";

/**
 * Agent-facing function to execute any on-chain action
 * via 1Shot relayer with the user's delegation
 */
export async function executeAgentAction(params: {
  context: string;
  to: Address;
  data: Hex;
  description: string;
}) {
  // 1. Log the action for transparency
  console.log(`Agent executing: ${params.description}`);
  console.log(`Target: ${params.to}`);

  // 2. Submit via relayer
  const txId = await relayer.sendTransaction({
    chainId: 8453, // Base
    context: params.context,
    transaction: {
      to: params.to,
      data: params.data,
    },
  });

  // 3. Wait for confirmation
  const receipt = await relayer.waitForTransaction(txId);

  // 4. Log result
  if (receipt.status === "confirmed") {
    console.log(`✅ ${params.description} - TX: ${receipt.transactionHash}`);
  } else {
    console.error(`❌ ${params.description} failed: ${receipt.error}`);
  }

  return receipt;
}
```

## 5.7 Testing the Relayer

```bash
# Test on Base Sepolia first
# 1. Deploy a test smart account
# 2. Create delegation
# 3. Send test transaction via relayer
# 4. Verify fee calculation
# 5. Check transaction status polling
```

## 5.8 Relayer Configuration

```typescript
// src/lib/oneshot/config.ts
export const ONESHOT_CONFIG = {
  mainnet: {
    url: "https://relayer.1shotapi.com/relayers",
    chainId: 8453, // Base
  },
  testnet: {
    url: "https://relayer.testnet.1shotapi.com/relayers",
    chainId: 84532, // Base Sepolia
  },
  pricing: {
    flatFee: 0.01, // $0.01 for small tx
    premium: 0.2, // 20% premium on gas
    minTransaction: 0.01, // Minimum tx value for flat fee
  },
} as const;
```

## 5.9 Security Considerations

| Consideration | Implementation |
|---------------|----------------|
| Replay protection | Each delegation has unique nonce |
| Gas price spikes | Check fee estimates before submitting |
| Failed transactions | Poll status and handle failures gracefully |
| Rate limiting | Implement exponential backoff on 429 |
| Context expiry | Verify delegation hasn't expired before use |

## 5.10 Deliverables Checklist

- [ ] 1Shot relayer client with JSON-RPC methods
- [ ] `relayer_getFeeData` fetches current gas estimates
- [ ] `relayer_send7710Transaction` submits delegated transactions
- [ ] `relayer_getStatus` polls for transaction confirmation
- [ ] Booking payment flow uses relayer for gas sponsorship
- [ ] Error handling for all relayer error states
- [ ] Fee data displayed in UI
- [ ] Budget tracking after successful transactions

---

**Next Phase:** [Phase 6 - Venice AI Integration](phase6.md)
