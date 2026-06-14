# Phase 1: Project Setup & Environment

> **Goal:** Establish the complete development environment for the Sirius AI Travel/Booking Agent with all dependencies installed and project scaffolding ready.

---

## 1.1 Project Overview

**Sirius** is an AI-powered travel and booking agent that leverages:
- **MetaMask Smart Accounts Kit** (ERC-7710 Delegation)
- **x402 Payment Protocol** for automated micropayments
- **1Shot API Relayer** (EIP-7710 gas sponsorship)
- **Venice AI** for reasoning & travel research
- **Ollama + Qwen 2.5 3B** for local intent parsing
- **Next.js** frontend with TypeScript

## 1.2 Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | >= 20.x | Runtime |
| pnpm / bun | Latest | Package manager |
| MetaMask Extension | Latest | Wallet & smart account management |
| Ollama | >= 0.5.x | Local LLM hosting |
| Git | Latest | Version control |
| Foundry (forge) | Latest | Smart contract development |
| Docker (optional) | Latest | Local testnet |

## 1.3 Project Scaffolding

```bash
# Create Next.js project with TypeScript
pnpm create next-app@latest sirius --typescript --tailwind --app --src-dir
cd sirius

# Initialize Git
git init && git commit --allow-empty -m "chore: initial commit"

# Create monorepo-style directory structure
mkdir -p \
  src/app/api/venice \
  src/app/api/ollama \
  src/app/api/booking \
  src/app/api/x402 \
  src/components/chat \
  src/components/booking \
  src/lib/smart-account \
  src/lib/delegation \
  src/lib/x402 \
  src/lib/oneshot \
  src/lib/venice \
  src/lib/ollama \
  src/lib/agent \
  src/hooks \
  src/types \
  contracts \
  scripts \
  tests
```

## 1.4 Installing Dependencies

### Core Smart Account & Blockchain Dependencies

```bash
# MetaMask Smart Accounts Kit
pnpm add @metamask/smart-accounts-kit@latest
pnpm add @metamask/smart-accounts-kit/experimental

# x402 payment protocol
pnpm add @x402/core @x402/fetch @metamask/x402

# Viem & Wagmi for blockchain interactions
pnpm add viem wagmi @tanstack/react-query

# Wallet connection
pnpm add @rainbow-me/rainbowkit @web3modal/wagmi

# Smart contract development
pnpm add -D hardhat @nomicfoundation/hardhat-toolbox
```

### Venice AI & AI Dependencies

```bash
# Venice AI API client (OpenAI-compatible)
pnpm add openai

# Ollama client for local LLM
pnpm add ollama

# LangChain (optional, for agent orchestration)
pnpm add @langchain/core @langchain/community
```

### UI & Utilities

```bash
pnpm add @radix-ui/react-dialog @radix-ui/react-dropdown-menu
pnpm add @radix-ui/react-toast lucide-react clsx tailwind-merge
pnpm add zod date-fns
pnpm add -D @types/node tsx
```

## 1.5 Environment Configuration

Create `.env.local`:

```env
# === Venice AI ===
VENICE_API_KEY=your_venice_api_key_here
VENICE_API_BASE_URL=https://api.venice.ai/api/v1

# === Ollama (Local) ===
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b

# === 1Shot API Relayer ===
ONESHOT_RELAYER_URL=https://relayer.1shotapi.com/relayers
ONESHOT_CHAIN_ID=8453  # Base mainnet

# === Smart Account ===
NEXT_PUBLIC_SMART_ACCOUNT_FACTORY=0x...
NEXT_PUBLIC_DELEGATION_MANAGER=0x...
NEXT_PUBLIC_USDC_CONTRACT=0x...

# === App ===
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## 1.6 TypeScript Configuration

Create `src/types/index.ts`:

```typescript
// Core domain types
export interface TravelRequest {
  destination: string;
  checkIn: string; // ISO date
  checkOut: string;
  maxBudget: number;
  currency: string;
  preferences: string[];
}

export interface BookingOption {
  id: string;
  name: string;
  price: number;
  currency: string;
  rating: number;
  description: string;
  amenities: string[];
  imageUrl: string;
}

export interface DelegationConfig {
  spendingLimit: bigint;
  expiryTimestamp: bigint;
  allowedDestinations: `0x${string}`[];
  maxTransactionsPerDay: number;
}
```

## 1.7 Verify Setup

```bash
# Run development server
pnpm dev

# Verify TypeScript compilation
pnpm tsc --noEmit

# Test Venice API connection
curl -X GET "https://api.venice.ai/api/v1/models" \
  -H "Authorization: Bearer $VENICE_API_KEY"

# Verify Ollama is running
curl http://localhost:11434/api/tags
```

## 1.8 Deliverables Checklist

- [ ] Next.js app runs on `localhost:3000`
- [ ] Environment variables configured
- [ ] TypeScript compiles without errors
- [ ] Venice API responds to test request
- [ ] Ollama serves Qwen 2.5 3B locally
- [ ] MetaMask extension installed
- [ ] Foundry/Hardhat compiles sample contract
- [ ] Git initialized with `.gitignore`

---

**Next Phase:** [Phase 2 - Smart Account Foundation (ERC-7710)](phase2.md)
