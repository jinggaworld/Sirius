import { ConnectWallet } from "@/components/wallet/ConnectWallet";
import { SmartAccountDashboard } from "@/components/smart-account/SmartAccountDashboard";
import { PermissionGrant } from "@/components/delegation/PermissionGrant";
import { PermissionStatus } from "@/components/delegation/PermissionStatus";
import { GasSponsorshipStatus } from "@/components/payment/GasSponsorshipStatus";
import { OllamaStatus } from "@/components/ollama/OllamaStatus";
import { AgentChat } from "@/components/chat/AgentChat";

export default function Chat() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Breadcrumb */}
      <section className="border-b border-white/5 bg-[#050508]">
        <div className="mx-auto w-full max-w-6xl px-4 py-3 flex items-center gap-2 text-xs">
          <a href="/" className="text-white/40 hover:text-white/70 transition-colors">Dashboard</a>
          <span className="text-white/20">/</span>
          <span className="text-white/60">Assistant</span>
        </div>
      </section>

      {/* Main content */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 p-4 lg:p-6">
        {/* Sidebar */}
        <aside className="hidden w-72 shrink-0 space-y-3 lg:block">
          <ConnectWallet />
          <SmartAccountDashboard />
          <PermissionGrant />
          <PermissionStatus />
          <GasSponsorshipStatus />
          <OllamaStatus />
        </aside>

        {/* Chat area */}
        <main className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0c0d14]/60 backdrop-blur-sm shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
          <div className="border-b border-white/5 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">✨</span>
              <span className="text-sm font-medium text-white/80">Assistant</span>
            </div>
            <div className="flex items-center gap-3">
              <a href="/" className="text-[10px] uppercase tracking-wider text-white/30 hover:text-white/60 transition-colors">
                Dashboard
              </a>
              <span className="text-[10px] uppercase tracking-wider text-white/30">Sepolia</span>
            </div>
          </div>
          <AgentChat />
        </main>
      </div>

      {/* Bottom wallet bar for mobile */}
      <div className="border-t border-white/10 bg-[#0c0d14] p-3 lg:hidden">
        <div className="flex gap-2">
          <ConnectWallet />
        </div>
      </div>
    </div>
  );
}
