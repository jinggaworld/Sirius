import { relayer, type TransactionStatus } from "./relayer";
import { type Address, type Hex } from "viem";
import { sepolia } from "viem/chains";

export interface AgentActionParams {
  /** EIP-7710 delegation context */
  context: string;
  /** Target contract address */
  to: Address;
  /** ABI-encoded calldata */
  data: Hex;
  /** Human-readable description for logging */
  description: string;
}

/**
 * Execute an on-chain action via the 1Shot relayer on behalf of a user
 * who has granted a delegation.
 *
 * This is the primary entry point the Sirius agent uses to perform
 * any blockchain transaction (booking payment, token transfer, etc.).
 */
export async function executeAgentAction(
  params: AgentActionParams
): Promise<TransactionStatus> {
  console.log(`[Agent] Executing: ${params.description}`);
  console.log(`[Agent] Target: ${params.to}`);

  // Submit via relayer
  const txId = await relayer.sendTransaction({
    chainId: sepolia.id,
    to: params.to,
    data: params.data,
  });

  console.log(`[Agent] TX submitted: ${txId}`);

  // Wait for confirmation
  const receipt = await relayer.waitForTransaction(txId);

  const isConfirmed = receipt.status === 200;

  if (isConfirmed) {
    console.log(
      `[Agent] ✅ ${params.description} – TX: ${receipt.receipt?.transactionHash}`,
    );
  } else {
    console.error(
      `[Agent] ❌ ${params.description} failed: ${receipt.error ?? "Unknown"}`,
    );
  }

  return receipt;
}
