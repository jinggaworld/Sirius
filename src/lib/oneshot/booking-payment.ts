import { relayer } from "./relayer";
import type { TransactionStatus } from "./relayer";
import { type Address } from "viem";
import { sepolia } from "viem/chains";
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
    .getFeeData(sepolia.id)
    .then((fd) =>
      console.log(
        `[1Shot] Gas price: ${(BigInt(fd.gasPrice) / 10n ** 9n).toString()} Gwei, min fee: $${fd.minFee}`
      )
    )
    .catch(() => {});

  // ── Submit via relayer ───────────────────────────────────────────
  const txIdentifier = await relayer.sendTransaction({
    chainId: sepolia.id,
    to: params.hotelContract,
    data: params.bookingData as `0x${string}`,
  });

  console.log(`[1Shot] Transaction submitted: ${txIdentifier}`);

  // ── Wait for confirmation ────────────────────────────────────────
  const receipt = await relayer.waitForTransaction(txIdentifier);

  const isConfirmed = receipt.status === 200;

  if (isConfirmed) {
    // Deduct from delegation budget
    updateRemainingBudget(permission.context, amount);

    const updated = getPermissionByContext(permission.context);

    return {
      success: true,
      transactionHash: receipt.receipt?.transactionHash ?? null,
      remainingBudget: updated?.remainingBudget ?? "0",
      receipt,
    };
  }

  return {
    success: false,
    transactionHash: receipt.receipt?.transactionHash ?? null,
    remainingBudget: permission.remainingBudget,
    receipt,
  };
}
