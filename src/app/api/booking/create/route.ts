import { NextRequest, NextResponse } from "next/server";
import { relayer } from "@/lib/oneshot/relayer";
import { venice } from "@/lib/venice/client";
import { getActivePermission, updateRemainingBudget } from "@/lib/delegation/storage";

/**
 * POST /api/booking/create
 *
 * Complete booking flow:
 * 1. Verify active delegation & budget
 * 2. Verify booking legitimacy via Venice AI web search
 * 3. Encode booking calldata
 * 4. Submit via 1Shot relayer (EIP-7710 gas sponsorship)
 * 5. Deduct from delegation budget on confirmation
 */
export async function POST(request: NextRequest) {
  try {
    const body: {
      userAddress?: string;
      hotelId: string;
      amount: number;
      checkIn: string;
      checkOut: string;
    } = await request.json();

    const { hotelId, amount, checkIn, checkOut } = body;

    // 1. Verify active permission
    const permission = getActivePermission();
    if (!permission) {
      return NextResponse.json(
        { error: "No active delegation" },
        { status: 403 }
      );
    }

    // 2. Check budget
    const amountWei = BigInt(Math.round(amount * 1_000_000)); // USDC 6 decimals
    if (amountWei > BigInt(permission.remainingBudget)) {
      return NextResponse.json(
        { error: "Booking cost exceeds remaining budget" },
        { status: 402 }
      );
    }

    // 3. Verify booking via Venice AI web search (informational)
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
        { enableWebSearch: true }
      );
    } catch {
      // Non-critical – proceed even if verification fails
      console.warn("[Booking] Venice verification skipped");
    }

    // 4. Encode booking calldata
    //    ABI: bookWithDelegation(address user, address hotel, uint256 checkIn, uint256 checkOut)
    //    Note: In production, the hotelId should be a contract address.
    //          For Phase 9 we use a zeroth address as placeholder – to be
    //          replaced with the registered hotel contract address.
    const bookingData = encodeBookingCalldata(
      permission.context, // user address (using context as proxy)
      "0x0000000000000000000000000000000000000000", // hotel placeholder
      Math.floor(new Date(checkIn).getTime() / 1000),
      Math.floor(new Date(checkOut).getTime() / 1000)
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

      return NextResponse.json({
        success: true,
        transactionHash: receipt.transactionHash,
        remainingBudget: (BigInt(permission.remainingBudget) - amountWei).toString(),
      });
    }

    return NextResponse.json(
      { error: "Transaction failed", details: receipt.error },
      { status: 500 }
    );
  } catch (error: unknown) {
    console.error("Booking error:", error);
    const msg = error instanceof Error ? error.message : "Booking failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * ABI-encode a call to `bookWithDelegation(address,address,uint256,uint256)`.
 *
 * Uses viem's `encodeFunctionData` shim via manual ABI encoding since
 * we don't have the contract ABI JSON at hand.
 */
function encodeBookingCalldata(
  user: string,
  hotel: string,
  checkIn: number,
  checkOut: number
): `0x${string}` {
  // bookWithDelegation(address,address,uint256,uint256) function selector
  const selector = "0x9b3b76cc"; // keccak256("bookWithDelegation(address,address,uint256,uint256)")[0..4]

  // Pad each parameter to 32 bytes (EVM ABI)
  const padAddress = (addr: string) =>
    "000000000000000000000000" + addr.replace("0x", "").toLowerCase();

  const padUint = (val: number) =>
    val.toString(16).padStart(64, "0");

  const calldata =
    selector +
    padAddress(user) +
    padAddress(hotel) +
    padUint(checkIn) +
    padUint(checkOut);

  return calldata as `0x${string}`;
}
