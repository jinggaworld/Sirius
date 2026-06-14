import { relayer } from "@/lib/oneshot/relayer";
import { getActivePermission, updateRemainingBudget } from "@/lib/delegation/storage";
import { verifyBooking } from "@/lib/venice/booking-verifier";
import { bookingTracker } from "@/lib/agent/booking-tracker";
import type { ActionTracker } from "../actions";
import type { AgentAction } from "../actions";
import type { ParsingResult } from "@/lib/ollama/pipeline";

/**
 * Handle a "book_hotel" intent by:
 * 1. Checking active delegation & budget
 * 2. Verifying via Venice web search
 * 3. Submitting on-chain via 1Shot relayer
 * 4. Updating local booking tracker
 */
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

    const searchContext = parsed.intent.entities.destination ?? hotelName;
    const verification = await verifyBooking(searchContext, "");
    actions.completeAction(verifyDesc, verification);

    if (!verification.isLegitimate && verification.confidence > 0.5) {
      return {
        response: `⚠️ I found potential issues with this booking:\n${verification.warnings.join("\n")}\n\nWould you like to proceed anyway or look for alternatives?`,
        actions: actions.all,
      };
    }

    // 2. Estimate budget
    const budget = parsed.intent.entities.budget ?? 200;
    const amountWei = BigInt(Math.round(budget * 3 * 1_000_000)); // 3 nights

    if (amountWei > BigInt(permission.remainingBudget)) {
      actions.failAction(
        paymentDesc,
        `Booking cost (${budget * 3} USDC) exceeds remaining budget`
      );
      return {
        response: `❌ The estimated cost ($${budget * 3}) exceeds your remaining budget. Please increase your spending limit.`,
        actions: actions.all,
      };
    }

    // 3. Submit via 1Shot relayer to the BookingHandler contract
    //    This calls bookWithDelegation(user, hotel, checkIn, checkOut)
    const checkIn = Math.floor(Date.now() / 1000);
    const checkOut = checkIn + 3 * 86400;

    const bookingData = encodeBookingCalldata(
      permission.delegationManager,
      "0x0000000000000000000000000000000000000000", // hotel contract (placeholder)
      checkIn,
      checkOut
    );

    const txIdentifier = await relayer.sendTransaction({
      chainId: 8453,
      context: permission.context,
      transaction: {
        to: (process.env.NEXT_PUBLIC_BOOKING_CONTRACT ??
          "0x0000000000000000000000000000000000000000") as `0x${string}`,
        data: bookingData,
      },
    });

    const receipt = await relayer.waitForTransaction(txIdentifier);

    if (receipt.status === "confirmed") {
      // Deduct from delegation budget
      updateRemainingBudget(permission.context, amountWei);

      // Record locally
      bookingTracker.addBooking({
        id: crypto.randomUUID(),
        hotel: hotelName,
        destination: searchContext,
        checkIn: new Date(checkIn * 1000).toISOString(),
        checkOut: new Date(checkOut * 1000).toISOString(),
        amount: budget * 3,
        currency: "USD",
        transactionHash: receipt.transactionHash ?? "",
        status: "confirmed",
        timestamp: Date.now(),
      });

      actions.completeAction(paymentDesc, receipt);

      return {
        response:
          `✅ Booking confirmed! Transaction: ${receipt.transactionHash}\n` +
          `Your stay at ${hotelName} is booked. Enjoy your trip!`,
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

/**
 * ABI-encode bookWithDelegation(address,address,uint256,uint256).
 * Function selector: keccak256("bookWithDelegation(address,address,uint256,uint256)")
 */
function encodeBookingCalldata(
  user: string,
  hotel: string,
  checkIn: number,
  checkOut: number
): `0x${string}` {
  const selector = "0x9b3b76cc";
  const padAddress = (addr: string) =>
    "000000000000000000000000" + addr.replace("0x", "").toLowerCase();
  const padUint = (val: number) => val.toString(16).padStart(64, "0");

  return (
    selector +
    padAddress(user) +
    padAddress(hotel) +
    padUint(checkIn) +
    padUint(checkOut)
  ) as `0x${string}`;
}
