"use client";

import { useAccount, useDisconnect, useWalletClient } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useState } from "react";
import { initializeSmartAccount } from "@/lib/smart-account/setup";

export function ConnectWallet() {
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { disconnect } = useDisconnect();
  const [smartAccountAddress, setSmartAccountAddress] = useState<string>("");
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInitSmartAccount = async () => {
    if (!address || !walletClient?.account) return;
    setIsInitializing(true);
    setError(null);
    try {
      const smartAccount = await initializeSmartAccount(address, walletClient as any);
      setSmartAccountAddress(smartAccount.address);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to initialize smart account";
      setError(msg);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleDisconnect = () => {
    setSmartAccountAddress("");
    setError(null);
    disconnect();
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 space-y-3 card-hover">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
        Wallet
      </h3>

      <ConnectButton.Custom>
        {({ account, chain, openConnectModal, mounted }) => {
          const ready = mounted;
          const connected = ready && account && chain;

          return (
            <div
              {...(!ready && {
                "aria-hidden": true,
                style: {
                  opacity: 0,
                  pointerEvents: "none",
                  userSelect: "none",
                },
              })}
            >
              {!connected ? (
                <button
                  onClick={openConnectModal}
                  type="button"
                  className="w-full rounded-lg bg-[#6366f1] py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4f46e5] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] active:scale-[0.98]"
                >
                  Connect MetaMask
                </button>
              ) : (
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22d3ee] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22d3ee]" />
                    </span>
                    <span className="font-medium text-[#22d3ee]">
                      Connected
                    </span>
                    <span className="text-[10px] text-white/30 font-mono ml-auto">
                      Sepolia
                    </span>
                  </div>

                  <div className="rounded-lg bg-white/5 p-2.5 border border-white/5">
                    <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">EOA</p>
                    <p className="font-mono text-xs text-white/80">{account.displayName}</p>
                  </div>

                  {!smartAccountAddress && walletClient?.account && (
                    <button
                      onClick={handleInitSmartAccount}
                      disabled={isInitializing}
                      className="w-full rounded-lg bg-white/5 border border-white/10 py-2 text-sm font-medium text-white/80 transition-all hover:bg-white/10 hover:border-[#22d3ee]/30 disabled:opacity-50 active:scale-[0.98]"
                    >
                      {isInitializing ? (
                        <span className="flex items-center justify-center gap-2">
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          Initializing...
                        </span>
                      ) : (
                        "Initialize Smart Account"
                      )}
                    </button>
                  )}

                  {smartAccountAddress && (
                    <div className="rounded-lg bg-[#6366f1]/10 border border-[#6366f1]/20 p-2.5">
                      <p className="text-[10px] text-[#6366f1]/80 uppercase tracking-wider mb-0.5">Smart Account</p>
                      <p className="font-mono text-xs text-[#6366f1]">
                        {smartAccountAddress.slice(0, 6)}...
                        {smartAccountAddress.slice(-4)}
                      </p>
                    </div>
                  )}

                  {error && (
                    <p className="rounded-lg bg-red-500/10 border border-red-500/20 p-2 text-xs text-red-400">
                      {error}
                    </p>
                  )}

                  <button
                    onClick={handleDisconnect}
                    className="w-full rounded-lg border border-red-500/20 py-2 text-xs text-red-400 transition-all hover:bg-red-500/10 active:scale-[0.98]"
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>
          );
        }}
      </ConnectButton.Custom>
    </div>
  );
}
