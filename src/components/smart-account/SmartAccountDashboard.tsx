"use client";

import { useSmartAccount } from "@/hooks/useSmartAccount";
import { useBalance } from "wagmi";
import { formatEther } from "viem";

export function SmartAccountDashboard() {
  const { address, isEoaConnected, isLoading, error } = useSmartAccount();
  const { data: balance, isLoading: balanceLoading } = useBalance({
    address,
  });

  if (!isEoaConnected) {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        Connect your wallet to view smart account details.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground animate-pulse">
        Loading smart account...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-800 dark:bg-red-950">
        Error: {error.message}
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Smart Account
      </h3>

      <div className="space-y-2 text-sm">
        <div className="rounded-lg bg-muted p-2.5">
          <p className="text-xs text-muted-foreground">Address</p>
          <p className="font-mono text-xs break-all">{address}</p>
        </div>

        <div className="rounded-lg bg-muted p-2.5">
          <p className="text-xs text-muted-foreground">Balance</p>
          {balanceLoading ? (
            <p className="text-sm animate-pulse">Loading...</p>
          ) : (
            <p className="text-lg font-semibold">
              {balance
                ? `${Number(formatEther(balance.value)).toFixed(4)} ${balance.symbol}`
                : "0 ETH"}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-muted p-2.5">
          <span
            className={`h-2 w-2 rounded-full ${
              balance ? "bg-green-500" : "bg-amber-500"
            }`}
          />
          <span className="text-xs">
            {balance ? "Deployed ✅" : "Counterfactual (not deployed)"}
          </span>
        </div>
      </div>
    </div>
  );
}
