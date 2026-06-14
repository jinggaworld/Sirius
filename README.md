# 🌌 Sirius AI Travel Agent

> **Autonomous travel booking agent powered by AI + Crypto Payments**

Sirius is a smart travel agent that lets you book hotels using natural language. It combines **MetaMask Smart Accounts**, **ERC-7710 Delegation** (one-time permission with spending limits), **x402 Micropayments**, and **1Shot Gas Sponsorship** to create a seamless booking experience where the AI handles everything — from understanding your request to executing on-chain payments.

---

## ✨ Features

- **💬 Natural Language Booking** — "Carikan hotel di Bali tanggal 20 Juli, budget $50/malam"
- **🤖 On-Device AI Parsing** — Ollama Qwen 3B runs locally for fast intent classification
- **🔍 Venice AI Research** — Web search + reasoning for hotel recommendations
- **🔐 One-Time Permission** — Grant ERC-7710 delegation with spending limit, no per-transaction approvals
- **⛽ Gas Sponsorship** — 1Shot API relayer handles gas fees via EIP-7710
- **💳 x402 Payments** — Pay-per-request inference with automatic 402 interception
- **📊 Budget Tracking** — Daily/monthly spend caps, delegation budget enforcement
- **🌐 Bahasa Indonesia Support** — Bilingual prompts & date parsing

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    User Interface (Next.js)               │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌────────┐  │
│  │  Chat    │  │  Wallet  │  │  Permission│  │  Booking│  │
│  │  Window  │  │  Connect │  │  Status    │  │  Cards  │  │
│  └────┬─────┘  └────┬─────┘  └─────┬─────┘  └────┬───┘  │
└───────┼──────────────┼──────────────┼──────────────┼──────┘
        │              │              │              │
┌───────▼──────────────▼──────────────▼──────────────▼─────┐
│                  Agent Orchestrator Layer                  │
│  ┌──────────────────────────────────────────────────────┐ │
│  │  Intent Parser → Context Manager → Action Executor   │ │
│  │  (Ollama/Qwen)      (Memory)         (Router)        │ │
│  └──────────────────────────────────────────────────────┘ │
└───────┬──────────────────┬──────────────────┬─────────────┘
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

### Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, React 19, Tailwind CSS 4, RainbowKit |
| **AI (Parsing)** | Ollama + Qwen 2.5 (3B), local LLM |
| **AI (Research)** | Venice AI API with web search |
| **Smart Accounts** | MetaMask Smart Accounts Kit (ERC-4337) |
| **Delegation** | ERC-7710 / ERC-7715 one-time permissions |
| **Payments** | x402 micropayments + 1Shot gas sponsorship |
| **Smart Contracts** | Solidity 0.8+, Hardhat, Base network |
| **Testing** | Vitest (unit + integration) |
| **Deployment** | Vercel |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** v20+
- **pnpm** (`npm install -g pnpm`)
- **Ollama** with Qwen 2.5 (3B): `ollama pull qwen2.5:3b`
- **MetaMask** browser extension with Smart Accounts enabled

### Installation

```bash
git clone https://github.com/your-username/sirius
cd sirius
pnpm install
```

### Environment Variables

Copy `.env.example` to `.env.local` and fill in your keys:

```bash
cp .env.example .env.local
```

Required:
- `VENICE_API_KEY` — Get at [venice.ai](https://venice.ai)
- `ONESHOT_RELAYER_URL` — 1Shot relayer endpoint
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` — Get at [walletconnect.com](https://walletconnect.com)
- `NEXT_PUBLIC_USDC_CONTRACT` — USDC contract address on Base

### Development

```bash
# 1. Start Ollama (local LLM)
ollama serve

# 2. Start the dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and connect your MetaMask wallet to get started.

### Test Suite

```bash
# Unit tests (47 tests across 8 files)
pnpm test:unit

# All checks (TypeScript, lint, build)
pnpm test:all
```

---

## 🧪 Testing

| Test File | Coverage |
|-----------|----------|
| `tests/unit/booking-encoder.test.ts` | ABI encoding, selector detection |
| `tests/unit/cost-tracker.test.ts` | Venice AI cost estimation |
| `tests/unit/input-sanitizer.test.ts` | Input validation, injection stripping |
| `tests/unit/monitoring.test.ts` | Event logging, metrics, subscribers |
| `tests/unit/permissions.test.ts` | ERC-7715 permission request creation |
| `tests/unit/performance.test.ts` | Performance metric tracking |
| `tests/unit/rate-limiter.test.ts` | Sliding-window rate limiting |
| `tests/unit/x402-client.test.ts` | x402 client factory |
| `tests/integration/agent-workflow.test.ts` | End-to-end agent flow (requires Ollama) |

---

## 🔐 Security

- **Rate Limiting** — Sliding-window per-IP limits on all API routes
- **Input Sanitization** — Strips prompt injection, control chars, XSS vectors
- **HTTPS Only** — x402 proxy rejects non-HTTPS endpoints
- **Server-Side API Keys** — Venice & Booking keys never exposed to the browser
- **Delegation Validation** — Budget and expiry checked before every transaction
- **Double Payment Protection** — On-chain `bookings` mapping prevents reuse

---

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── booking/create/     # Booking API with 1Shot relayer
│   │   ├── venice/chat/        # Venice AI proxy (server-side key)
│   │   └── x402/proxy/         # x402 payment proxy
│   └── page.tsx                # Main UI layout
├── components/
│   ├── booking/                # BookingCard, BookingResults
│   ├── chat/                   # AgentChat UI
│   ├── delegation/             # PermissionGrant, PermissionStatus
│   ├── ollama/                 # OllamaStatus
│   ├── payment/                # GasSponsorshipStatus
│   ├── smart-account/          # SmartAccountDashboard
│   └── wallet/                 # ConnectWallet
├── lib/
│   ├── abi/                    # Booking calldata encoder
│   ├── agent/                  # SiriusAgent orchestrator, handlers, memory
│   ├── delegation/             # ERC-7710 storage & permissions
│   ├── ollama/                 # Local LLM client & intent parser
│   ├── oneshot/                # 1Shot relayer client
│   ├── security/               # Rate limiter, input sanitizer
│   ├── venice/                 # Venice AI client, cost tracker, skills
│   └── x402/                   # x402 payment client
└── types/                      # Type declarations
contracts/                      # BookingHandler.sol (USDC payments)
tests/                          # Unit & integration tests
```

---

## 🧭 User Flow

1. **Connect Wallet** — MetaMask Smart Account connection
2. **Grant Permission** — One-time ERC-7710 delegation with spending limit
3. **Chat Naturally** — "Find hotels in Bali, $50/night, June 20-23"
4. **AI Research** — Venice AI searches web for current prices & reviews
5. **Book with One Click** — Agent encodes calldata, submits via 1Shot relayer
6. **Auto-Pay** — Delegation budget deducted, transaction confirmed on Base
7. **Track** — View upcoming trips, past bookings, and remaining budget

---

## 🌟 Hackathon Tracks

### Best x402 + ERC-7710
- ✅ x402 payment flow with ERC-7710 delegations
- ✅ One-time permission with spending limit
- ✅ Autonomous payment without per-transaction approval
- ✅ On-chain delegation verification

### Venice AI Integration Bonus
- ✅ Travel research with web search
- ✅ x402 payment support for AI inference
- ✅ Structured output extraction from Venice responses

---

## 📄 License

MIT
