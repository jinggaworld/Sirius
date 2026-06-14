"use client";

import { useAccount, useWalletClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { initializeSmartAccount } from "@/lib/smart-account/setup";
import { type Account } from "viem";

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

      // Extract the account from the wallet client
      const signer = walletClient.account as unknown as Pick<
        Account,
        "address" | "signMessage" | "signTypedData"
      >;
      return initializeSmartAccount(address, signer);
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
