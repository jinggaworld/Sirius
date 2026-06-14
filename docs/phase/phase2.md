# Phase 2: Smart Account Foundation (ERC-7710)

> **Goal:** Deploy and integrate MetaMask Smart Accounts with ERC-7710 delegation capabilities, forming the foundation for autonomous agent transactions.

---

## 2.1 Understanding ERC-7710

**ERC-7710 (Smart Contract Delegation)** standardizes how smart accounts delegate capabilities:
- **Delegator:** The user who grants permission
- **Delegate:** The account/agent that receives permission
- **Delegation Manager:** On-chain contract managing delegation state
- **Caveats:** Constraints on the delegation (amount, time, destination)

```
┌─────────────┐         ┌──────────────────┐         ┌──────────────┐
│  User EOA   │ ───────▶│ MetaMask Smart   │ ───────▶│  Delegation  │
│  (Signer)   │  sign   │ Account (ERC-4337)│  deploy  │  Manager     │
└─────────────┘         └──────────────────┘         └──────┬───────┘
                                                            │
                                                            ▼
                                                  ┌──────────────────┐
                                                  │  Sirius Agent    │
                                                  │  (Delegate)      │
                                                  └──────────────────┘
```

## 2.2 Smart Account Initialization

### Install & Configure Smart Account Kit

```typescript
// src/lib/smart-account/setup.ts
import {
  Implementation,
  toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import { createPublicClient, http, type Address } from "viem";
import { base } from "viem/chains";

// Public client for reading chain state
const publicClient = createPublicClient({
  chain: base,
  transport: http(),
});

// Initialize a MetaMask Smart Account from user's EOA
export async function initializeSmartAccount(
  signerAddress: Address,
  signer: { account: { address: Address; signMessage: any; signTypedData: any } }
) {
  const smartAccount = await toMetaMaskSmartAccount({
    client: publicClient,
    implementation: Implementation.Hybrid, // Hybrid = EOA + SC capabilities
    deployParams: [
      signerAddress,    // owner
      [],               // initial modules
      [],               // initial guardians
      [],               // initial delegations
    ],
    signer,
  });

  return smartAccount;
}
```

### Wallet Connection Component

```tsx
// src/components/wallet/ConnectWallet.tsx
"use client";

import { useAccount, useConnect, useDisconnect } from "wagmi";
import { useState } from "react";
import { initializeSmartAccount } from "@/lib/smart-account/setup";

export function ConnectWallet() {
  const { address, isConnected } = useAccount();
  const { connectors, connect } = useConnect();
  const { disconnect } = useDisconnect();
  const [smartAccountAddress, setSmartAccountAddress] = useState<string>("");

  const handleConnect = async () => {
    const result = await connect({ connector: connectors[0] });
    if (result?.accounts?.[0]) {
      // Initialize smart account after EOA connection
      const account = await initializeSmartAccount(
        result.accounts[0] as `0x${string}`,
        { account: { address: result.accounts[0] as `0x${string}` } }
      );
      setSmartAccountAddress(account.address);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {!isConnected ? (
        <button onClick={handleConnect}>Connect MetaMask</button>
      ) : (
        <div>
          <p>EOA: {address}</p>
          {smartAccountAddress && (
            <p>Smart Account: {smartAccountAddress}</p>
          )}
          <button onClick={() => disconnect()}>Disconnect</button>
        </div>
      )}
    </div>
  );
}
```

## 2.3 Wagmi Provider Setup

```tsx
// src/providers/WagmiProvider.tsx
"use client";

import { WagmiProvider, createConfig, http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";
import { metaMask } from "wagmi/connectors";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const config = createConfig({
  chains: [base, baseSepolia],
  connectors: [metaMask()],
  transports: {
    [base.id]: http(),
    [baseSepolia.id]: http(),
  },
});

const queryClient = new QueryClient();

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  );
}
```

## 2.4 Smart Account Deployment

Deploy the smart account when first interaction is needed:

```typescript
// src/lib/smart-account/deploy.ts
import { toMetaMaskSmartAccount } from "@metamask/smart-accounts-kit";
import { type Hash } from "viem";

export async function deploySmartAccount(smartAccount: any): Promise<Hash> {
  // The first user operation triggers deployment
  const txHash = await smartAccount.sendTransaction({
    to: smartAccount.address, // self-call to deploy
    value: 0n,
    data: "0x", // empty calldata
  });

  return txHash;
}
```

## 2.5 Smart Account Utility Hooks

```typescript
// src/hooks/useSmartAccount.ts
import { useAccount, useWalletClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { initializeSmartAccount } from "@/lib/smart-account/setup";

export function useSmartAccount() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();

  const { data: smartAccount, isLoading } = useQuery({
    queryKey: ["smart-account", address],
    queryFn: async () => {
      if (!address || !walletClient) return null;
      return initializeSmartAccount(address, walletClient);
    },
    enabled: !!address && !!walletClient,
  });

  return {
    smartAccount,
    address: smartAccount?.address as `0x${string}` | undefined,
    isLoading,
    isConnected,
  };
}
```

## 2.6 Balance & State Display

```tsx
// src/components/smart-account/SmartAccountDashboard.tsx
"use client";

import { useSmartAccount } from "@/hooks/useSmartAccount";
import { useBalance } from "wagmi";

export function SmartAccountDashboard() {
  const { address, isConnected } = useSmartAccount();
  const { data: balance } = useBalance({
    address,
    watch: true,
  });

  if (!isConnected) return <p>Connect wallet to view smart account</p>;

  return (
    <div className="rounded-lg border p-4">
      <h3>Smart Account Details</h3>
      <p>Address: {address}</p>
      <p>Balance: {balance?.formatted} {balance?.symbol}</p>
      <p>Deployed: {balance ? "✅ Yes" : "⏳ Pending"}</p>
    </div>
  );
}
```

## 2.7 Testing Smart Account

```typescript
// tests/smart-account.test.ts
import { describe, it, expect } from "vitest";
// Test with local anvil or baseSepolia fork

describe("Smart Account", () => {
  it("should initialize from EOA signer", async () => {
    // Test initialization logic
  });

  it("should deploy on first transaction", async () => {
    // Test deployment
  });
});
```

## 2.8 Key Concepts Summary

| Concept | Description |
|---------|-------------|
| **ERC-4337** | Account Abstraction standard (user operations) |
| **ERC-7710** | Smart Contract Delegation standard |
| **Hybrid Mode** | EOA + Smart Account capabilities combined |
| **UserOp** | User Operation — pseudo-transaction object |
| **Bundler** | Service that bundles UserOps into blocks |

## 2.9 Error Handling

```typescript
export class SmartAccountError extends Error {
  constructor(
    message: string,
    public code: "DEPLOY_FAILED" | "SIGN_FAILED" | "NETWORK_ERROR"
  ) {
    super(message);
    this.name = "SmartAccountError";
  }
}
```

## 2.10 Deliverables Checklist

- [ ] Smart Account initializes from EOA signer
- [ ] Wallet connect/disconnect flow works
- [ ] Smart account address is derived and displayed
- [ ] Wagmi provider configured for Base/BASE Sepolia
- [ ] Smart account balance displayed
- [ ] Error handling for failed operations

---

**Next Phase:** [Phase 3 - Delegation & Advanced Permissions (ERC-7715)](phase3.md)
