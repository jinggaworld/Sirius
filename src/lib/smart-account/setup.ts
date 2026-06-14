import {
  Implementation,
  toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import {
  createPublicClient,
  http,
  type Address,
  type WalletClient,
} from "viem";
import { sepolia } from "viem/chains";

/**
 * Get a public client for the given chain ID.
 * Defaults to Sepolia testnet.
 */
function getPublicClient(chainId?: number) {
  const chain = chainId === sepolia.id ? sepolia : sepolia;
  return createPublicClient({ chain, transport: http() });
}

/**
 * Initialize a MetaMask Smart Account from a user's EOA.
 *
 * In wagmi v3, `walletClient.account` doesn't have `signMessage`/`signTypedData`
 * methods — signing is done through the `walletClient` itself.
 * This function creates a signer wrapper that delegates to the wallet client.
 *
 * @param address      - The EOA address
 * @param walletClient - The wagmi WalletClient (from `useWalletClient()`)
 * @param chainId      - Optional chain ID (defaults to Sepolia)
 */
export async function initializeSmartAccount(
  address: Address,
  walletClient: WalletClient,
  chainId?: number,
) {
  const publicClient = getPublicClient(chainId);

  // Create a signer that delegates signing to the wallet client.
  // This is needed because wagmi v3's walletClient.account doesn't
  // expose signMessage/signTypedData directly.
  const signer = {
    address,
    signMessage: async ({ message }: { message: any }) => {
      const sig = await walletClient.signMessage({
        account: walletClient.account!,
        message: message as any,
      });
      return sig;
    },
    signTypedData: async (params: any) => {
      const sig = await walletClient.signTypedData({
        account: walletClient.account!,
        ...params,
      });
      return sig;
    },
  };

  // viem version mismatch between project and smart-accounts-kit
  // uses two slightly different viem copies – cast to bridge them
  const smartAccount = await toMetaMaskSmartAccount({
    client: publicClient as any,
    implementation: Implementation.Hybrid,
    deployParams: [
      address,       // owner
      [] as any[],   // initial modules
      [] as any[],   // initial guardians
      [] as any[],   // initial delegations
    ],
    deploySalt: "0x0" as `0x${string}`,
    signer: { account: signer as any },
  });

  return smartAccount;
}
