# Phase 3: Delegation & Advanced Permissions (ERC-7715)

> **Goal:** Implement one-time user authorization via ERC-7715 Advanced Permissions, allowing the Sirius agent to execute transactions within defined spending limits without requiring per-transaction approval.

---

## 3.1 ERC-7715 Overview

**ERC-7715 (Advanced Permissions)** defines JSON-RPC methods for dapps to request granular permissions from users:

- `wallet_requestExecutionPermissions` — Request permission set
- `wallet_grantExecutionPermissions` — User grants permissions
- **Permission Scopes:** Define *what* actions are allowed
- **Rules:** Define constraints (expiry, spending limits, destinations)

### Permission Lifecycle

```
User clicks "Authorize Agent"
        │
        ▼
Dapp calls wallet_requestExecutionPermissions()
        │
        ▼
MetaMask shows permission approval UI
        │
        ▼
User reviews & signs (one-time)
        │
        ▼
Permission context stored
        │
        ▼
Agent can now execute within limits (no further approvals)
```

## 3.2 Requesting Permissions

```typescript
// src/lib/delegation/permissions.ts
import { type Address } from "viem";
import { base } from "viem/chains";

export interface PermissionRequest {
  from: Address;         // User's address
  to: Address;           // Session delegate address (could be agent's address)
  permissions: Array<{
    type: string;        // e.g., "native-token-allowance" | "erc20-allowance"
    data: {
      token?: Address;   // USDC address for ERC-20
      amount: string;    // Max spend limit as string (wei)
    };
  }>;
  rules: Array<{
    type: string;        // e.g., "expiry", "allowedDestinations"
    data: Record<string, any>;
  }>;
  isAdjustmentAllowed?: boolean;
}

export const DEFAULT_SPENDING_LIMIT = "1000000000"; // 1000 USDC (6 decimals)
export const DEFAULT_EXPIRY = 30 * 24 * 60 * 60;    // 30 days in seconds

export function createBasePermissionRequest(
  userAddress: Address,
  delegateAddress: Address,
  spendingLimit: string = DEFAULT_SPENDING_LIMIT,
  expiryDays: number = 30
): PermissionRequest {
  const expiry = Math.floor(Date.now() / 1000) + expiryDays * 24 * 60 * 60;

  return {
    from: userAddress,
    to: delegateAddress,
    permissions: [
      {
        type: "erc20-allowance",
        data: {
          token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // Base USDC
          amount: spendingLimit,
        },
      },
    ],
    rules: [
      {
        type: "expiry",
        data: { expiry },
      },
    ],
    isAdjustmentAllowed: true, // Allow wallet to adjust limits
  };
}
```

## 3.3 Permission Grant UI

```tsx
// src/components/delegation/PermissionGrant.tsx
"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { useSmartAccount } from "@/hooks/useSmartAccount";
import { createBasePermissionRequest } from "@/lib/delegation/permissions";

export function PermissionGrant() {
  const { address } = useAccount();
  const { smartAccount } = useSmartAccount();
  const [spendingLimit, setSpendingLimit] = useState("100");
  const [expiryDays, setExpiryDays] = useState(30);
  const [isGranting, setIsGranting] = useState(false);
  const [permissionContext, setPermissionContext] = useState<string | null>(null);

  const handleGrant = async () => {
    if (!address || !smartAccount) return;

    setIsGranting(true);
    try {
      // Convert USDC amount to raw units (USDC has 6 decimals)
      const rawAmount = (parseFloat(spendingLimit) * 1_000_000).toString();

      const permissionRequest = createBasePermissionRequest(
        address,
        smartAccount.address as `0x${string}`,
        rawAmount,
        expiryDays
      );

      // This triggers MetaMask's permission request UI
      const permission = await window.ethereum!.request({
        method: "wallet_requestExecutionPermissions",
        params: [permissionRequest],
      });

      setPermissionContext(permission.context);
      localStorage.setItem("permission_context", JSON.stringify(permission));
    } catch (error) {
      console.error("Permission grant failed:", error);
    } finally {
      setIsGranting(false);
    }
  };

  return (
    <div className="rounded-xl border bg-card p-6">
      <h2 className="text-xl font-bold mb-4">Authorize Sirius Agent</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Grant one-time permission for the AI agent to make bookings on your
        behalf within your set limits.
      </p>

      <div className="space-y-4">
        <div>
          <label>Spending Limit (USDC)</label>
          <input
            type="number"
            value={spendingLimit}
            onChange={(e) => setSpendingLimit(e.target.value)}
            className="w-full rounded-md border p-2"
            disabled={!!permissionContext}
          />
        </div>

        <div>
          <label>Expires In (days)</label>
          <input
            type="number"
            value={expiryDays}
            onChange={(e) => setExpiryDays(Number(e.target.value))}
            className="w-full rounded-md border p-2"
            disabled={!!permissionContext}
          />
        </div>

        {!permissionContext ? (
          <button
            onClick={handleGrant}
            disabled={isGranting}
            className="w-full rounded-md bg-primary p-2 text-white"
          >
            {isGranting ? "Requesting..." : "Grant Permission"}
          </button>
        ) : (
          <div className="rounded-md bg-green-50 p-3 text-green-800">
            ✅ Agent authorized! You can close this.
          </div>
        )}
      </div>
    </div>
  );
}
```

## 3.4 Storing & Managing Permissions

```typescript
// src/lib/delegation/storage.ts
interface StoredPermission {
  context: string;
  delegationManager: `0x${string}`;
  grantedAt: number;
  expiresAt: number;
  spendingLimit: string;
  remainingBudget: string;
}

export function savePermission(permission: StoredPermission): void {
  const existing = loadPermissions();
  existing.push(permission);
  localStorage.setItem("sirius_permissions", JSON.stringify(existing));
}

export function loadPermissions(): StoredPermission[] {
  const raw = localStorage.getItem("sirius_permissions");
  return raw ? JSON.parse(raw) : [];
}

export function getActivePermission(): StoredPermission | null {
  const permissions = loadPermissions();
  const now = Date.now();
  return (
    permissions.find((p) => p.expiresAt > now && Number(p.remainingBudget) > 0) ??
    null
  );
}
```

## 3.5 Redelegation Support

Redelegation allows the agent to pass a subset of its authority to sub-agents:

```typescript
// src/lib/delegation/redelegation.ts
import { type Address } from "viem";

export interface RedelegationRequest {
  originalContext: string;
  subDelegate: Address;
  limitedScope: {
    maxAmount: string;
    allowedEndpoints: string[];
  };
}

export async function createRedelegation(
  request: RedelegationRequest
): Promise<string> {
  // Create a sub-delegation with limited scope from the original permission
  return window.ethereum!.request({
    method: "wallet_requestExecutionPermissions",
    params: [
      {
        from: request.originalContext,
        to: request.subDelegate,
        permissions: [
          {
            type: "erc20-allowance",
            data: {
              token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
              amount: request.limitedScope.maxAmount,
            },
          },
        ],
        rules: [
          {
            type: "expiry",
            data: {
              expiry: Math.floor(Date.now() / 1000) + 7 * 86400, // 7 days
            },
          },
        ],
        isAdjustmentAllowed: false,
      },
    ],
  });
}
```

## 3.6 Permission Status Component

```tsx
// src/components/delegation/PermissionStatus.tsx
export function PermissionStatus() {
  const permission = getActivePermission();

  if (!permission) {
    return (
      <div className="rounded-md bg-amber-50 p-3 text-amber-800">
        ⚠️ No active permissions. Authorize the agent to start booking.
      </div>
    );
  }

  const remaining = permission.remainingBudget;
  const total = permission.spendingLimit;
  const remainingFormatted = (Number(remaining) / 1_000_000).toFixed(2);
  const totalFormatted = (Number(total) / 1_000_000).toFixed(2);
  const pctUsed = ((1 - Number(remaining) / Number(total)) * 100).toFixed(1);
  const expiresIn = Math.max(
    0,
    Math.floor((permission.expiresAt - Date.now()) / (1000 * 60 * 60 * 24))
  );

  return (
    <div className="rounded-xl border p-4">
      <h3>Permission Status</h3>
      <div className="mt-2 space-y-1 text-sm">
        <p>Budget: ${remainingFormatted} / ${totalFormatted} USDC</p>
        <div className="h-2 rounded-full bg-gray-200">
          <div
            className="h-full rounded-full bg-blue-600"
            style={{ width: `${pctUsed}%` }}
          />
        </div>
        <p>Expires in: {expiresIn} days</p>
      </div>
    </div>
  );
}
```

## 3.7 Security Considerations

| Risk | Mitigation |
|------|------------|
| Overspending | Strict spending limits in permission rules |
| Expired permissions | Enforce expiry checks before execution |
| Replay attacks | Include nonce/chain ID in delegation |
| Malicious sub-agents | Limit redelegation scope strictly |
| Permission bleed | `isAdjustmentAllowed: true` lets wallet enforce safety |

## 3.8 Testing Delegation Flow

```bash
# Test using MetaMask test dapp or local test environment
# 1. Connect wallet
# 2. Grant permission with $50 USDC limit
# 3. Verify permission context is returned
# 4. Reload page - verify permission persists
# 5. Try to execute within limit - should succeed
# 6. Try to exceed limit - should fail
```

## 3.9 Deliverables Checklist

- [ ] `wallet_requestExecutionPermissions` triggers MetaMask UI
- [ ] Permission context is stored and retrievable
- [ ] Spending limits are enforced client-side
- [ ] Expiry dates are validated
- [ ] Redelegation flow works for sub-agents
- [ ] Permission status displayed in UI
- [ ] localStorage persistence across sessions

---

**Next Phase:** [Phase 4 - x402 Micropayment Integration](phase4.md)
