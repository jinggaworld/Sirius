"use client";

import { useState } from "react";
import {
  useAccount,
  useWalletClient,
  usePublicClient,
} from "wagmi";
import type { BookingTxData } from "@/lib/agent/handlers/booking";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";

// ── Contract Addresses ────────────────────────────────────────────

const MOCK_USDC =
  (process.env.NEXT_PUBLIC_USDC_CONTRACT ??
    "0xb8e57c52bb01054561f01b9cad0bccac71379f84") as `0x${string}`;
const BOOKING_HANDLER =
  (process.env.NEXT_PUBLIC_BOOKING_CONTRACT ??
    "0xb2acdaf9049256eb7cb3d138cd25cafa70607ed5") as `0x${string}`;

// ── ABIs ───────────────────────────────────────────────────────────

const ERC20_ABI = [
  {
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

const BOOKING_ABI = [
  {
    inputs: [
      { name: "hotel", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "checkIn", type: "uint256" },
      { name: "checkOut", type: "uint256" },
    ],
    name: "bookHotel",
    outputs: [{ name: "bookingId", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "hotel", type: "address" },
      { name: "price", type: "uint256" },
    ],
    name: "setHotelPrice",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

// ── Component ──────────────────────────────────────────────────────

interface Props {
  bookingTx: BookingTxData;
  onConfirmed: (txHash: string) => void;
}

export function ConfirmBooking({ bookingTx, onConfirmed }: Props) {
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();

  const [step, setStep] = useState<"idle" | "approving" | "booking" | "done" | "error">("idle");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!walletClient || !address) {
      setError("Please connect your wallet first.");
      return;
    }

    setError(null);
    setStep("approving");

    try {
      const amount = BigInt(bookingTx.spendAmount);

      // Step 1: Approve MockUSDC
      const approveHash = await walletClient.writeContract({
        address: MOCK_USDC,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [BOOKING_HANDLER, amount],
        account: address,
      });
      await publicClient!.waitForTransactionReceipt({ hash: approveHash });

      // Step 2: Call bookHotel
      const HOTEL_PLACEHOLDER = "0x0000000000000000000000000000000000000000" as const;

      setStep("booking");
      const bookHash = await walletClient.writeContract({
        address: BOOKING_HANDLER,
        abi: BOOKING_ABI,
        functionName: "bookHotel",
        args: [
          HOTEL_PLACEHOLDER,
          amount,
          BigInt(bookingTx.checkIn),
          BigInt(bookingTx.checkOut),
        ],
        account: address,
      });
      const receipt = await publicClient!.waitForTransactionReceipt({
        hash: bookHash,
      });

      if (receipt.status === "success") {
        setTxHash(bookHash);
        setStep("done");
        onConfirmed(bookHash);
      } else {
        throw new Error("Transaction reverted");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Transaction failed";
      setError(msg);
      setStep("error");
    }
  };

  return (
    <div className="rounded-xl border border-[#6366f1]/20 bg-[#6366f1]/5 backdrop-blur-sm p-4">
      <h4 className="mb-3 text-sm font-medium text-white/80 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-[#6366f1] animate-pulse" />
        Confirm Booking
      </h4>

      <div className="mb-4 space-y-1.5 text-xs">
        <div className="flex items-center gap-2 text-white/70">
          <span>🏨</span>
          <span>{bookingTx.hotelName}</span>
        </div>
        <div className="flex items-center gap-2 text-white/70">
          <span>💰</span>
          <span>${bookingTx.amount} USDC</span>
        </div>
        <div className="flex items-center gap-2 text-white/70">
          <span>📅</span>
          <span>
            {new Date(bookingTx.checkIn * 1000).toLocaleDateString()} –{" "}
            {new Date(bookingTx.checkOut * 1000).toLocaleDateString()}
          </span>
        </div>
      </div>

      {step === "idle" && (
        <button
          onClick={handleConfirm}
          className="w-full rounded-lg bg-[#6366f1] py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4f46e5] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] active:scale-[0.98]"
        >
          Confirm Booking in MetaMask ✍️
        </button>
      )}

      {step === "approving" && (
        <div className="flex items-center gap-2 text-sm text-[#6366f1]/80">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Step 1/2: Approving MockUSDC...</span>
        </div>
      )}

      {step === "booking" && (
        <div className="flex items-center gap-2 text-sm text-[#6366f1]/80">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Step 2/2: Confirming booking...</span>
        </div>
      )}

      {step === "done" && (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium text-[#22d3ee]">
            <CheckCircle className="w-4 h-4" />
            Booking confirmed!
          </p>
          <p className="break-all text-[10px] text-white/30 font-mono">
            Tx: {txHash}
          </p>
        </div>
      )}

      {step === "error" && (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium text-red-400">
            <XCircle className="w-4 h-4" />
            Failed: {error}
          </p>
          <button
            onClick={handleConfirm}
            className="w-full rounded-lg bg-white/5 border border-white/10 py-2 text-sm font-medium text-white/70 transition-all hover:bg-white/10 active:scale-[0.98]"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
