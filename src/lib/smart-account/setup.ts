import {
  Implementation,
  toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import {
  createPublicClient,
  http,
  type Address,
  type Account,
} from "viem";
import { base, baseSepolia } from "viem/chains";

/**
 * Get a public client for the given chain ID.
 * Falls back to Base mainnet if chainId is not recognised.
 */
function getPublicClient(chainId?: number) {
  const chain = chainId === baseSepolia.id ? baseSepolia : base;
  return createPublicClient({ chain, transport: http() });
}

/**
 * Initialize a MetaMask Smart Account from a user's EOA signer.
 *
 * @param signerAddress - The EOA address that will own the smart account
 * @param signer        - viem Account object (typically wagmi WalletClient.account)
 * @param chainId       - Optional chain ID (defaults to Base mainnet)
 */
export async function initializeSmartAccount(
  signerAddress: Address,
  signer: Pick<Account, "address" | "signMessage" | "signTypedData">,
  chainId?: number
) {
  const publicClient = getPublicClient(chainId);

  // viem version mismatch between project and smart-accounts-kit
  // uses two slightly different viem copies – cast to bridge them
  const smartAccount = await toMetaMaskSmartAccount({
    client: publicClient as any,
    implementation: Implementation.Hybrid,
    // Type assertion with 'as any[]' because the Smart Account Kit's deployParams
    // type varies across viem versions and would require per-version casts otherwise.
    // The runtime values are all empty arrays and a valid owner address.
    deployParams: [
      signerAddress, // owner
      [] as any[],   // initial modules
      [] as any[],   // initial guardians
      [] as any[],   // initial delegations
    ],
    deploySalt: "0x0" as `0x${string}`,
    signer: { account: signer as any },
  });

  return smartAccount;
}
