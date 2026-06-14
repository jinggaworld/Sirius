"use client";

import { useSmartAccount } from "@/hooks/useSmartAccount";
import { useBalance } from "wagmi";
import { formatEther } from "viem";
import { useState, useEffect } from "react";

export function SmartAccountDashboard() {
  const { address, isEoaConnected, isLoading, error } = useSmartAccount();
  const { data: balance, isLoading: balanceLoading } = useBalance({
    address,
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4">
        <div className="h-4 w-24 bg-white/5 rounded animate-pulse" />
      </div>
    );
  }

  if (!isEoaConnected) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4">
        <p className="text-xs text-white/40">Connect wallet to view smart account.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 space-y-2 animate-pulse">
        <div className="h-3 w-20 bg-white/5 rounded" />
        <div className="h-8 w-32 bg-white/5 rounded" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4">
        <p className="text-xs text-red-400">Error: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 space-y-3 card-hover">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
        Smart Account
      </h3>

      <div className="space-y-2 text-sm">
        <div className="rounded-lg bg-white/5 p-2.5 border border-white/5">
          <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">Address</p>
          <p className="font-mono text-xs text-white/70 break-all">
            {address?.slice(0, 10)}...{address?.slice(-6)}
          </p>
        </div>

        <div className="rounded-lg bg-white/5 p-2.5 border border-white/5">
          <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">Balance</p>
          {balanceLoading ? (
            <div className="h-6 w-20 bg-white/5 rounded animate-pulse" />
          ) : (
            <p className="text-base font-semibold text-white">
              {balance
                ? `${Number(formatEther(balance.value)).toFixed(4)} ${balance.symbol}`
                : "0 ETH"}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-white/5 p-2.5 border border-white/5">
          <span className={`relative flex h-2 w-2`}>
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${balance ? "bg-[#22d3ee]" : "bg-amber-500"} opacity-75`} />
            <span className={`relative inline-flex rounded-full h-2 w-2 ${balance ? "bg-[#22d3ee]" : "bg-amber-500"}`} />
          </span>
          <span className="text-xs text-white/60">
            {balance ? "Deployed ✅" : "Counterfactual"}
          </span>
        </div>
      </div>
    </div>
  );
}
