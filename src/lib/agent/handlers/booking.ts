import { getActivePermission, updateRemainingBudget } from "@/lib/delegation/storage";
import { verifyBooking } from "@/lib/ai/booking-verifier";
import { bookingTracker } from "@/lib/agent/booking-tracker";
import type { ActionTracker } from "../actions";
import type { AgentAction } from "../actions";
import type { ParsingResult } from "@/lib/ollama/pipeline";

export interface BookingTxData {
  hotelName: string;
  destination: string;
  amount: number;        // in USDC (6 decimals raw = amount * 1_000_000)
  checkIn: number;       // unix seconds
  checkOut: number;      // unix seconds
  spendAmount: string;   // raw USDC amount as string (6 decimals)
}

/**
 * Handle a "book_hotel" intent:
 * 1. Verifies booking via web search
 * 2. Checks budget from permission
 * 3. Returns transaction data for the UI to submit via MetaMask
 *
 * On-chain submission is handled by the ConfirmBooking component
 * which calls MockUSDC.approve() + BookingHandler.bookHotel()
 * directly from the user's wallet.
 */
export async function handleHotelBooking(
  parsed: ParsingResult,
  actions: ActionTracker
): Promise<{ response: string; actions: AgentAction[]; bookingTx?: BookingTxData }> {
  // ── Check delegation (optional for direct MetaMask flow) ──────
  const permission = getActivePermission();
  const budget = parsed.intent.entities.budget ?? 60;
  const totalCost = budget * 3; // 3 nights
  const amountWei = BigInt(Math.round(totalCost * 1_000_000));

  if (permission && amountWei > BigInt(permission.remainingBudget)) {
    return {
      response:
        `❌ The estimated cost ($${totalCost}) exceeds your remaining budget. ` +
        `Please increase your spending limit.`,
      actions: actions.all,
    };
  }

  const hotelName = parsed.intent.entities.destination ?? "hotel";
  const paymentDesc = `Processing booking for ${hotelName}`;
  actions.startAction("payment", paymentDesc);

  try {
    // 1. Verify the booking via web search
    const verifyDesc = `Verifying ${hotelName} booking`;
    actions.startAction("verification", verifyDesc);

    const searchContext = parsed.intent.entities.destination ?? hotelName;
    const verification = await verifyBooking(searchContext, "");
    actions.completeAction(verifyDesc, verification);

    if (!verification.isLegitimate && verification.confidence > 0.5) {
      return {
        response:
          `⚠️ I found potential issues with this booking:\n` +
          `${verification.warnings.join("\n")}\n\n` +
          `Would you like to proceed anyway or look for alternatives?`,
        actions: actions.all,
      };
    }

    // 2. Prepare transaction data (UI will handle MetaMask submission)
    const checkIn = Math.floor(Date.now() / 1000);
    const checkOut = checkIn + 3 * 86400;

    const bookingTx: BookingTxData = {
      hotelName,
      destination: searchContext,
      amount: totalCost,
      checkIn,
      checkOut,
      spendAmount: amountWei.toString(),
    };

    // Record locally optimistically
    bookingTracker.addBooking({
      id: crypto.randomUUID(),
      hotel: hotelName,
      destination: searchContext,
      checkIn: new Date(checkIn * 1000).toISOString(),
      checkOut: new Date(checkOut * 1000).toISOString(),
      amount: totalCost,
      currency: "USD",
      transactionHash: "",
      status: "pending",
      timestamp: Date.now(),
    });

    actions.completeAction(paymentDesc, bookingTx);

    const response =
      `✅ **${hotelName}** verified! Here's your booking summary:\n\n` +
      `🏨 **${hotelName}**\n` +
      `💰 **$${totalCost} USDC** ($${budget}/night × 3 nights)\n` +
      `📅 ${new Date(checkIn * 1000).toLocaleDateString()} – ` +
      `${new Date(checkOut * 1000).toLocaleDateString()}\n\n` +
      `Click the **Confirm Booking** button below to approve ` +
      `MockUSDC spending and confirm in MetaMask. ✍️`;

    return { response, actions: actions.all, bookingTx };
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    actions.failAction(paymentDesc, errMsg);
    return {
      response: `❌ Booking failed: ${errMsg}`,
      actions: actions.all,
    };
  }
}
