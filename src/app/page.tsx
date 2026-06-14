import { ConnectWallet } from "@/components/wallet/ConnectWallet";
import { SmartAccountDashboard } from "@/components/smart-account/SmartAccountDashboard";
import { PermissionGrant } from "@/components/delegation/PermissionGrant";
import { PermissionStatus } from "@/components/delegation/PermissionStatus";
import { GasSponsorshipStatus } from "@/components/payment/GasSponsorshipStatus";
import { OllamaStatus } from "@/components/ollama/OllamaStatus";

export default function Home() {
  return (
    <div className="flex flex-col flex-1">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm dark:bg-black/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <span className="text-xl">🌌</span>
          <h1 className="text-lg font-semibold tracking-tight">Sirius</h1>
          <span className="text-xs text-muted-foreground">
            AI Travel Agent
          </span>
        </div>
      </header>

      {/* Main content */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 p-4 lg:p-6">
        {/* Sidebar */}
        <aside className="hidden w-72 shrink-0 space-y-4 lg:block">
          <ConnectWallet />
          <SmartAccountDashboard />
          <PermissionGrant />
          <PermissionStatus />
          <GasSponsorshipStatus />
          <OllamaStatus />
        </aside>

        {/* Chat area placeholder */}
        <main className="flex flex-1 flex-col rounded-xl border bg-white/50 dark:bg-black/50">
          <div className="flex flex-1 items-center justify-center p-8 text-center">
            <div className="max-w-sm space-y-4">
              <span className="text-5xl">🌌</span>
              <h2 className="text-xl font-semibold">
                Welcome to Sirius
              </h2>
              <p className="text-sm text-muted-foreground">
                Your AI travel agent. Connect your wallet, grant permission,
                and let me handle your travel booking — from research to
                payment.
              </p>
              <div className="rounded-lg bg-muted p-3 text-left text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-1">
                  Try saying:
                </p>
                <p>"Carikan hotel di Bali tanggal 20 Juli, budget $50/malam"</p>
                <p className="mt-1">
                  "Plan itinerary for Tokyo for 5 days"
                </p>
              </div>
            </div>
          </div>

          {/* Input placeholder */}
          <div className="border-t p-4">
            <div className="rounded-lg border bg-white p-3 text-sm text-muted-foreground dark:bg-zinc-900">
              <span>Connect wallet and grant permission to start booking...</span>
            </div>
          </div>
        </main>
      </div>

      {/* Bottom wallet bar for mobile */}
      <div className="border-t bg-white p-3 lg:hidden dark:bg-black">
        <div className="flex gap-2">
          <ConnectWallet />
        </div>
      </div>
    </div>
  );
}
