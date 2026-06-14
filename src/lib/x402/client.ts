import { x402Client, x402HTTPClient } from "@x402/core/client";
import { x402Erc7710Client } from "@metamask/x402";
import { wrapFetchWithPayment } from "@x402/fetch";

export interface X402ClientInstance {
  /** Payment-aware fetch that intercepts 402 responses */
  fetch: typeof fetch;
  coreClient: x402Client;
  httpClient: x402HTTPClient;
}

/**
 * Create a payment-enabled fetch client backed by an ERC-7710
 * delegation provider derived from a MetaMask Smart Account.
 *
 * @param smartAccount – The user's smart account instance returned by
 *                       `toMetaMaskSmartAccount`.
 */
export async function createX402Client(
  smartAccount: unknown
): Promise<X402ClientInstance> {
  // Dynamic import – the experimental module has fragile peer-dep
  // boundaries and should not be eagerly loaded.
  const mod = await import(
    "@metamask/smart-accounts-kit/experimental"
  );

  const delegationProvider = mod.createx402DelegationProvider({
    account: smartAccount,
    delegationFilter: (delegation: { remainingAmount: bigint }) => {
      return delegation.remainingAmount > 0n;
    },
  });

  // The delegationProvider is typed as 'unknown' from the dynamic import;
  // @metamask/x402 expects its own internal x402DelegationProvider type.
  // Both carry the same shape at runtime, so a cast is safe here.
  const erc7710Client = new x402Erc7710Client({
    delegationProvider: delegationProvider as any,
  });

  // Register for all EVM networks
  const coreClient = new x402Client().register("eip155:*", erc7710Client);
  const httpClient = new x402HTTPClient(coreClient);

  // Wrap native fetch so 402 responses trigger automatic payment
  const fetchWithPayment = wrapFetchWithPayment(
    fetch.bind(globalThis),
    httpClient
  );

  return {
    fetch: fetchWithPayment,
    coreClient,
    httpClient,
  };
}
