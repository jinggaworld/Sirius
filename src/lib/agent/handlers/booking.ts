import { relayer } from "@/lib/oneshot/relayer";
import { getActivePermission } from "@/lib/delegation/storage";
import { verifyBooking } from "@/lib/venice/booking-verifier";
import type { ActionTracker, AgentAction } from "../actions";
import type { ParsingResult } from "@/lib/ollama/pipeline";

/** Placeholder – will be replaced with the real booking contract address in Phase 9. */
const PLACEHOLDER_CONTRACT = "0x0000000000000000000000000000000000000000" as const;

export async function handleHotelBooking(
  parsed: ParsingResult,
  actions: ActionTracker
): Promise<{ response: string; actions: AgentAction[] }> {
  // ── Check delegation ────────────────────────────────────────────
  const permission = getActivePermission();
  if (!permission) {
    return {
      response:
        "⚠️ You haven't authorized me to make payments. Please grant " +
        "permission first using the form in the sidebar.",
      actions: actions.all,
    };
  }

  const paymentDesc = "Processing booking payment";
  actions.startAction("payment", paymentDesc);

  try {
    // 1. Verify the booking via Venice web search
    const hotelName = parsed.intent.entities.destination ?? "hotel";
    const verifyDesc = `Verifying ${hotelName} booking`;
    actions.startAction("verification", verifyDesc);

    // Use destination as fallback search context if no website available
    const searchContext = parsed.intent.entities.destination ?? hotelName;
    const verification = await verifyBooking(searchContext, "");

    actions.completeAction(verifyDesc, verification);

    if (!verification.isLegitimate && verification.confidence > 0.5) {
      return {
        response: `⚠️ I found potential issues with this booking:\n${verification.warnings.join("\n")}\n\nWould you like to proceed anyway or look for alternatives?`,
        actions: actions.all,
      };
    }

    // 2. Process payment via 1Shot relayer
    // TODO(Phase-9): Replace PLACEHOLDER_CONTRACT and data with real
    //                hotel booking contract address and ABI-encoded calldata
    const txIdentifier = await relayer.sendTransaction({
      chainId: 8453, // Base
      context: permission.context,
      transaction: {
        to: PLACEHOLDER_CONTRACT,
        data: "0x" as `0x${string}`,
      },
    });

    const receipt = await relayer.waitForTransaction(txIdentifier);

    if (receipt.status === "confirmed") {
      actions.completeAction(paymentDesc, receipt);
      return {
        response:
          `✅ Booking confirmed! Transaction: ${receipt.transactionHash}\n` +
          "Your hotel is booked. Enjoy your stay!",
        actions: actions.all,
      };
    }

    throw new Error(receipt.error ?? "Booking transaction failed");
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    actions.failAction(paymentDesc, errMsg);
    return {
      response: `❌ Booking failed: ${errMsg}`,
      actions: actions.all,
    };
  }
}
