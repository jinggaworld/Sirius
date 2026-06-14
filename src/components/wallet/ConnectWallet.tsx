"use client";

import { useAccount, useConnect, useDisconnect, useWalletClient } from "wagmi";
import { useState } from "react";
import { initializeSmartAccount } from "@/lib/smart-account/setup";

export function ConnectWallet() {
  const { address, isConnected } = useAccount();
  const { connectors, connect } = useConnect();
  const { data: walletClient } = useWalletClient();
  const { disconnect } = useDisconnect();
  const [smartAccountAddress, setSmartAccountAddress] = useState<string>("");
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setError(null);
    try {
      await connect({ connector: connectors[0] });
    } catch (err: any) {
      setError(err?.details ?? err?.message ?? "Failed to connect wallet");
    }
  };

  const handleInitSmartAccount = async () => {
    if (!address || !walletClient?.account) return;
    setIsInitializing(true);
    setError(null);
    try {
      const signer = walletClient.account as any;
      const smartAccount = await initializeSmartAccount(address, signer);
      setSmartAccountAddress(smartAccount.address);
    } catch (err: any) {
      setError(err?.message ?? "Failed to initialize smart account");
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
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Wallet
      </h3>

      {!isConnected ? (
        <button
          onClick={handleConnect}
          className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
        >
          Connect MetaMask
        </button>
      ) : (
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            <span className="font-medium text-green-600">Connected</span>
          </div>

          <div className="rounded-lg bg-muted p-2.5">
            <p className="text-xs text-muted-foreground">EOA</p>
            <p className="font-mono text-xs">
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </p>
          </div>

          {!smartAccountAddress && walletClient?.account ? (
            <button
              onClick={handleInitSmartAccount}
              disabled={isInitializing}
              className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {isInitializing ? "Initializing..." : "Initialize Smart Account"}
            </button>
          ) : smartAccountAddress ? (
            <div className="rounded-lg bg-indigo-50 p-2.5 dark:bg-indigo-950">
              <p className="text-xs text-indigo-600 dark:text-indigo-400">
                Smart Account
              </p>
              <p className="font-mono text-xs">
                {smartAccountAddress.slice(0, 6)}...
                {smartAccountAddress.slice(-4)}
              </p>
            </div>
          ) : null}

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            onClick={handleDisconnect}
            className="w-full rounded-lg border border-red-200 py-2 text-sm text-red-600 transition-colors hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950"
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
