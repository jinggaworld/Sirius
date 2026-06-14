import { NextRequest, NextResponse } from "next/server";
import { relayer } from "@/lib/oneshot/relayer";
import { venice } from "@/lib/venice/client";
import { getActivePermission, updateRemainingBudget } from "@/lib/delegation/storage";
import { encodeBookingCalldata } from "@/lib/abi/booking-encoder";
import { checkRateLimit, getRateLimitKey } from "@/lib/security/rate-limiter";
import {
  sanitizeUserInput,
  sanitizeHotelName,
  isValidAmount,
} from "@/lib/security/input-sanitizer";
import { monitoring } from "@/lib/monitoring";

/**
 * POST /api/booking/create
 *
 * Complete booking flow:
 * 1. Rate-limit check
 * 2. Verify active delegation & budget
 * 3. Verify booking legitimacy via Venice AI web search
 * 4. Encode booking calldata (shared encoder)
 * 5. Submit via 1Shot relayer (EIP-7710 gas sponsorship)
 * 6. Deduct from delegation budget on confirmation
 */
export async function POST(request: NextRequest) {
  const perfStart = performance.now();

  try {
    // 0. Rate limit
    const rateKey = getRateLimitKey(request, "booking");
    const rateResult = checkRateLimit(rateKey, { maxRequests: 10, windowMs: 60_000 });
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: "Too many booking requests. Please slow down." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.ceil((rateResult.resetAt - Date.now()) / 1000),
            ),
          },
        },
      );
    }

    const body: {
      userAddress?: string;
      hotelId: string;
      amount: number;
      checkIn: string;
      checkOut: string;
    } = await request.json();

    const hotelId = sanitizeHotelName(body.hotelId ?? "");
    const amount = body.amount ?? 0;
    const checkIn = sanitizeUserInput(body.checkIn ?? "", 20);
    const checkOut = sanitizeUserInput(body.checkOut ?? "", 20);

    // Validate inputs
    if (!hotelId || !amount || !checkIn || !checkOut) {
      return NextResponse.json(
        { error: "Missing required fields: hotelId, amount, checkIn, checkOut" },
        { status: 400 },
      );
    }

    if (!isValidAmount(String(amount))) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    // 1. Verify active permission
    const permission = getActivePermission();
    if (!permission) {
      return NextResponse.json(
        { error: "No active delegation. Grant permission in the sidebar first." },
        { status: 403 },
      );
    }

    // 2. Check budget
    const amountWei = BigInt(Math.round(amount * 1_000_000)); // USDC 6 decimals
    if (amountWei > BigInt(permission.remainingBudget)) {
      monitoring.logEvent({
        type: "payment",
        duration: performance.now() - perfStart,
        success: false,
        details: { error: "Insufficient budget", hotelId, amount },
      });
      return NextResponse.json(
        { error: "Booking cost exceeds remaining budget" },
        { status: 402 },
      );
    }

    // 3. Verify booking via Venice AI web search (informational, non-critical)
    try {
      await venice.chat(
        [
          {
            role: "system",
            content:
              "Verify this hotel booking is legitimate. Return JSON: { verified: boolean, warnings: string[] }",
          },
          {
            role: "user",
            content: `Verify hotel booking: ID=${hotelId}, Price=$${amount}, Dates=${checkIn} to ${checkOut}`,
          },
        ],
        { enableWebSearch: true, temperature: 0.2 },
      );
    } catch {
      // Non-critical – proceed even if verification fails
      console.warn("[Booking] Venice verification skipped");
    }

    // 4. Encode booking calldata via shared encoder
    const bookingData = encodeBookingCalldata(
      permission.context,
      "0x0000000000000000000000000000000000000000", // hotel contract placeholder
      Math.floor(new Date(checkIn).getTime() / 1000),
      Math.floor(new Date(checkOut).getTime() / 1000),
    );

    // 5. Submit via 1Shot relayer
    const txIdentifier = await relayer.sendTransaction({
      chainId: 8453, // Base
      context: permission.context,
      transaction: {
        to: (process.env.NEXT_PUBLIC_BOOKING_CONTRACT ??
          "0x0000000000000000000000000000000000000000") as `0x${string}`,
        data: bookingData,
      },
    });

    // 6. Wait for confirmation
    const receipt = await relayer.waitForTransaction(txIdentifier);

    if (receipt.status === "confirmed") {
      // Deduct from delegation budget
      updateRemainingBudget(permission.context, amountWei);

      monitoring.logEvent({
        type: "booking",
        duration: performance.now() - perfStart,
        success: true,
        details: {
          hotelId,
          amount,
          transactionHash: receipt.transactionHash,
        },
      });

      return NextResponse.json({
        success: true,
        transactionHash: receipt.transactionHash,
        remainingBudget: (BigInt(permission.remainingBudget) - amountWei).toString(),
      });
    }

    return NextResponse.json(
      { error: "Transaction failed", details: receipt.error },
      { status: 500 },
    );
  } catch (error: unknown) {
    console.error("Booking error:", error);
    const msg = error instanceof Error ? error.message : "Booking failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
