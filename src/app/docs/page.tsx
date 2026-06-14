import { BookOpen, Cpu, Wallet, Globe, Shield, DollarSign, ExternalLink, ChevronRight } from "lucide-react";

const sections = [
  {
    id: "overview",
    icon: <BookOpen className="w-4 h-4 text-[#6366f1]" />,
    title: "Overview",
    content: (
      <>
        <p className="text-white/70 leading-relaxed">
          Sirius is an <span className="text-white font-medium">AI-powered travel booking agent</span> that runs on-chain.
          It integrates MetaMask Smart Accounts (ERC-7710), x402 micropayments, and a custom AI orchestration layer
          to deliver a seamless travel booking experience on <span className="text-white font-medium">Sepolia testnet</span>.
        </p>
        <p className="text-white/70 leading-relaxed mt-3">
          Built for the <span className="text-white font-medium">HackQuest MetaMask Smart Accounts × 1Shot API Dev Cook Off 2026</span>,
          Sirius demonstrates how AI agents can autonomously search, recommend, and book travel accommodations
          using on-chain delegation and gas sponsorship.
        </p>
      </>
    ),
  },
  {
    id: "architecture",
    icon: <Cpu className="w-4 h-4 text-[#22d3ee]" />,
    title: "Architecture",
    content: (
      <>
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-medium text-white/80 mb-2">Frontend</h4>
            <p className="text-white/60 text-sm leading-relaxed">
              Next.js 16 App Router with Tailwind CSS v4. Dark-themed UI inspired by Fradium design system.
              Client components for wallet interaction, server components for static content.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-medium text-white/80 mb-2">AI Orchestration</h4>
            <p className="text-white/60 text-sm leading-relaxed">
              Local <span className="text-white/80">Ollama (qwen2.5:3b)</span> for intent parsing + entity extraction.
              <span className="text-white/80"> Groq (llama-3.3-70b)</span> for travel recommendations and booking verification.
              <span className="text-white/80"> Tavily</span> for real-time hotel search via web scraping.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-medium text-white/80 mb-2">Blockchain</h4>
            <p className="text-white/60 text-sm leading-relaxed">
              <span className="text-white/80">Viem</span> + <span className="text-white/80">Wagmi</span> for contract interaction.
              <span className="text-white/80"> RainbowKit</span> for wallet connection.
              <span className="text-white/80"> MetaMask Smart Accounts Kit</span> for ERC-7710 delegation.
              Deployed on <span className="text-white/80">Ethereum Sepolia</span> (chain ID 11155111).
            </p>
          </div>
        </div>
      </>
    ),
  },
  {
    id: "tech-stack",
    icon: <Cpu className="w-4 h-4 text-[#6366f1]" />,
    title: "Tech Stack",
    content: (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          { category: "Framework", items: ["Next.js 16", "TypeScript", "Tailwind CSS v4"] },
          { category: "Blockchain", items: ["Viem 2.x", "Wagmi 2.x", "RainbowKit", "MetaMask Smart Accounts", "Solidity 0.8.x"] },
          { category: "AI", items: ["Ollama (qwen2.5:3b)", "Groq (llama-3.3-70b)", "Tavily Search API", "LangChain"] },
          { category: "Infrastructure", items: ["Ethereum Sepolia", "1Shot Relayer API", "solc-js", "pnpm"] },
        ].map((group) => (
          <div key={group.category} className="rounded-lg bg-white/5 border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-[#6366f1]/70 font-semibold mb-2">{group.category}</p>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item} className="text-xs text-white/60 flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-white/20" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "smart-contracts",
    icon: <Shield className="w-4 h-4 text-[#22d3ee]" />,
    title: "Smart Contracts",
    content: (
      <div className="space-y-4">
        <div className="rounded-lg bg-white/5 border border-white/10 p-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-white/80">MockUSDC</span>
            <span className="text-[10px] text-white/30 font-mono">Sepolia</span>
          </div>
          <p className="text-xs text-white/50 mb-2">ERC-20 token with 6 decimals. Faucet mints 1,000 USDC per call.</p>
          <code className="block text-[11px] text-[#22d3ee]/80 font-mono bg-black/30 rounded p-2 break-all">
            0xb8e57c52bb01054561f01b9cad0bccac71379f84
          </code>
        </div>
        <div className="rounded-lg bg-white/5 border border-white/10 p-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-white/80">BookingHandler</span>
            <span className="text-[10px] text-white/30 font-mono">Sepolia</span>
          </div>
          <p className="text-xs text-white/50 mb-2">Handles hotel registration & booking with USDC payments.</p>
          <code className="block text-[11px] text-[#22d3ee]/80 font-mono bg-black/30 rounded p-2 break-all">
            0xb2acdaf9049256eb7cb3d138cd25cafa70607ed5
          </code>
        </div>
        <div className="flex gap-2">
          <a
            href="https://sepolia.etherscan.io/address/0xb8e57c52bb01054561f01b9cad0bccac71379f84"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[#6366f1]/70 hover:text-[#6366f1] transition-colors"
          >
            MockUSDC on Etherscan <ExternalLink className="w-3 h-3" />
          </a>
          <span className="text-white/20">·</span>
          <a
            href="https://sepolia.etherscan.io/address/0xb2acdaf9049256eb7cb3d138cd25cafa70607ed5"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[#6366f1]/70 hover:text-[#6366f1] transition-colors"
          >
            BookingHandler on Etherscan <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    ),
  },
  {
    id: "how-to-use",
    icon: <Globe className="w-4 h-4 text-[#6366f1]" />,
    title: "How to Use",
    content: (
      <div className="space-y-6">
        {[
          {
            step: "1",
            title: "Connect Wallet",
            desc: "Click 'Connect MetaMask' on the dashboard or chat sidebar. Make sure you're on Sepolia network (chain ID 11155111).",
            color: "#6366f1",
          },
          {
            step: "2",
            title: "Get Sepolia ETH",
            desc: "Use a Sepolia faucet (e.g., sepolia-faucet.pk910.de) to get test ETH for gas fees. You'll need ~0.01 ETH for testing.",
            color: "#22d3ee",
          },
          {
            step: "3",
            title: "Get MockUSDC",
            desc: "Run `npx tsx scripts/faucet.ts <your-address>` from the terminal to receive 1,000 test USDC, or call faucet() directly on Etherscan.",
            color: "#6366f1",
          },
          {
            step: "4",
            title: "Deploy Smart Account",
            desc: "Initialize your MetaMask Smart Account via the Connect Wallet card. This enables ERC-7710 delegation for agent spending.",
            color: "#22d3ee",
          },
          {
            step: "5",
            title: "Chat & Book",
            desc: "Go to the Assistant page and ask Sirius to find hotels. E.g., 'Carikan hotel di Bali budget $50/malam'. Select a hotel and confirm the booking in MetaMask.",
            color: "#6366f1",
          },
        ].map((s) => (
          <div key={s.step} className="flex gap-4">
            <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-white"
              style={{ background: s.color + "22", border: `1px solid ${s.color}44` }}>
              {s.step}
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-medium text-white/80 mb-1">{s.title}</h4>
              <p className="text-xs text-white/50 leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "features",
    icon: <DollarSign className="w-4 h-4 text-[#22d3ee]" />,
    title: "Key Features",
    content: (
      <div className="space-y-4">
        {[
          {
            icon: "💳",
            title: "MetaMask Smart Accounts (ERC-7710)",
            desc: "Delegated execution model where users grant one-time permissions for the AI agent to spend USDC on their behalf within defined limits.",
          },
          {
            icon: "⚡",
            title: "x402 Micropayments",
            desc: "Integrated with @x402/core and @metamask/x402 for efficient on-chain micropayments. Enables gasless booking via ERC-7710 delegation.",
          },
          {
            icon: "🤖",
            title: "AI Agent Orchestration",
            desc: "Multi-model AI pipeline: Ollama for intent parsing, Groq for recommendations + verification, Tavily for real-time hotel search.",
          },
          {
            icon: "🛡️",
            title: "Booking Verification",
            desc: "AI-powered verification against web sources to detect scams, fake listings, and refund issues before confirming any booking.",
          },
          {
            icon: "⛽",
            title: "1Shot Gas Sponsorship",
            desc: "Integration with 1Shot relayer API for gasless transactions. Falls back to direct MetaMask signing when relayer is unavailable.",
          },
          {
            icon: "📊",
            title: "On-Chain Booking Records",
            desc: "Every booking is recorded on-chain via BookingHandler contract with confirmed status, ensuring transparency and verifiability.",
          },
        ].map((f) => (
          <div key={f.title} className="rounded-lg bg-white/5 border border-white/10 p-3 card-hover">
            <div className="flex items-start gap-3">
              <span className="text-lg">{f.icon}</span>
              <div>
                <h4 className="text-sm font-medium text-white/80 mb-0.5">{f.title}</h4>
                <p className="text-xs text-white/50">{f.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "scripts",
    icon: <Cpu className="w-4 h-4 text-[#22d3ee]" />,
    title: "Useful Scripts",
    content: (
      <div className="space-y-2">
        {[
          { cmd: "npm run dev", desc: "Start development server" },
          { cmd: "npx tsx scripts/faucet.ts <address>", desc: "Get 1,000 MockUSDC (optional: send to address)" },
          { cmd: "npx tsx scripts/deploy-sepolia.ts", desc: "Re-deploy contracts to Sepolia" },
          { cmd: "npx tsx scripts/set-hotel-price.ts", desc: "Register hotel price for testing" },
        ].map((s) => (
          <div key={s.cmd} className="rounded-lg bg-black/40 border border-white/5 p-3">
            <code className="block text-xs text-[#22d3ee]/80 font-mono mb-1">{s.cmd}</code>
            <p className="text-[11px] text-white/40">{s.desc}</p>
          </div>
        ))}
      </div>
    ),
  },
];

export default function Docs() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-[#6366f1]/5 blur-[100px]" />
          <div className="absolute top-[-100px] right-[10%] w-[300px] h-[300px] rounded-full bg-[#22d3ee]/5 blur-[80px]" />
        </div>
        <div className="relative mx-auto w-full max-w-4xl px-4 pt-10 pb-8 sm:pt-14 sm:pb-10 text-center">
          <p className="text-[11px] sm:text-xs font-medium tracking-[0.25em] text-[#22d3ee]/60 uppercase mb-3">
            Documentation
          </p>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-medium leading-tight text-white">
            Sirius Documentation
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-white/50 text-sm sm:text-base">
            AI Travel Agent · Sepolia Testnet · MetaMask Smart Accounts · x402 Micropayments
          </p>
        </div>
      </section>

      {/* Table of Contents */}
      <nav className="mx-auto w-full max-w-4xl px-4 py-6">
        <div className="rounded-xl border border-white/10 bg-[#0c0d14]/60 backdrop-blur-sm p-4">
          <p className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3">Sections</p>
          <div className="flex flex-wrap gap-2">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-3 py-1.5 text-xs text-white/60 hover:text-white hover:bg-white/10 transition-all"
              >
                {s.icon}
                {s.title}
              </a>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="mx-auto w-full max-w-4xl px-4 pb-12 space-y-8">
        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="scroll-mt-24 rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-5 sm:p-6"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="rounded-lg bg-[#6366f1]/10 border border-[#6366f1]/20 p-1.5">
                {section.icon}
              </div>
              <h2 className="text-lg font-medium text-white">{section.title}</h2>
            </div>
            <div className="max-w-none">
              {section.content}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
