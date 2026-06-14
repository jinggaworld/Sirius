import { relayer, type TransactionStatus } from "./relayer";
import { type Address } from "viem";
import { base } from "viem/chains";
import {
  getActivePermission,
  getPermissionByContext,
  updateRemainingBudget,
} from "@/lib/delegation/storage";

export interface BookingPaymentParams {
  hotelContract: Address;
  /** ABI-encoded booking calldata */
  bookingData: string;
  /** Payment amount in USDC raw units (6 decimals) */
  amount: string;
}

export interface BookingPaymentResult {
  success: boolean;
  transactionHash: `0x${string}` | null;
  remainingBudget: string;
  receipt: TransactionStatus;
}

/**
 * Execute a booking payment using the active delegation via the
 * 1Shot permissionless relayer (gas sponsorship via EIP-7710).
 */
export async function payForBooking(
  params: BookingPaymentParams
): Promise<BookingPaymentResult> {
  const permission = getActivePermission();
  if (!permission) {
    throw new Error("No active delegation permission found. Grant permission first.");
  }

  // ── Budget check ─────────────────────────────────────────────────
  const amount = BigInt(params.amount);

  if (amount > BigInt(permission.remainingBudget)) {
    throw new Error(
      `Booking cost (${params.amount}) exceeds remaining budget (${permission.remainingBudget})`
    );
  }

  // ── Fee estimate (fire-and-forget, informational only) ───────────
  relayer
    .getFeeData(base.id)
    .then((fd) =>
      console.log(
        `[1Shot] Estimated gas: ${fd.estimatedTotalGas} ${fd.currency}`
      )
    )
    .catch(() => {});

  // ── Submit via relayer ───────────────────────────────────────────
  const txIdentifier = await relayer.sendTransaction({
    chainId: base.id,
    context: permission.context,
    transaction: {
      to: params.hotelContract,
      data: params.bookingData as `0x${string}`,
      value: "0",
    },
  });

  console.log(`[1Shot] Transaction submitted: ${txIdentifier}`);

  // ── Wait for confirmation ────────────────────────────────────────
  const receipt = await relayer.waitForTransaction(txIdentifier);

  if (receipt.status === "confirmed") {
    // Deduct from delegation budget
    updateRemainingBudget(permission.context, amount);

    // Read fresh budget from storage
    const updated = getPermissionByContext(permission.context);

    return {
      success: true,
      transactionHash: receipt.transactionHash,
      remainingBudget: updated?.remainingBudget ?? "0",
      receipt,
    };
  }

  return {
    success: false,
    transactionHash: receipt.transactionHash,
    remainingBudget: permission.remainingBudget,
    receipt,
  };
}
