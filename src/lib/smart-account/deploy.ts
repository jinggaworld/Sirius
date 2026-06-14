import { type Hash } from "viem";

/**
 * Deploy the smart account by sending a self-call user operation.
 * The first UserOperation from a fresh counterfactual address
 * will deploy the account contract on-chain.
 */
export async function deploySmartAccount(
  smartAccount: { sendTransaction: (args: any) => Promise<string>; address: string }
): Promise<Hash> {
  const txHash = await smartAccount.sendTransaction({
    to: smartAccount.address, // self-call to deploy
    value: 0n,
    data: "0x", // empty calldata
  });

  return txHash as Hash;
}
