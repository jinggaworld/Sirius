"use client";

import { useAccount, useWalletClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { initializeSmartAccount } from "@/lib/smart-account/setup";

export function useSmartAccount() {
  const { address, isConnected: isEoaConnected } = useAccount();
  const { data: walletClient } = useWalletClient();

  const {
    data: smartAccount,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["smart-account", address],
    queryFn: async () => {
      if (!address || !walletClient?.account) return null;

      // Pass the full walletClient — setup.ts creates a signer wrapper
      return initializeSmartAccount(address, walletClient as any);
    },
    enabled: !!address && !!walletClient?.account,
    staleTime: 30_000,
  });

  return {
    smartAccount,
    address: (smartAccount?.address ?? undefined) as `0x${string}` | undefined,
    isLoading,
    isEoaConnected,
    error,
  };
}
