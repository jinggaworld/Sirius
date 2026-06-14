# Phase 9: Travel Booking Workflow Implementation

> **Goal:** Implement the complete end-to-end travel booking workflow integrating all components — from user input to autonomous booking payment.

---

## 9.1 Complete Booking Flow

```
User: "Carikan hotel di Bali tanggal 20 Juli, budget $50/malam"
    │
    ▼
┌──────────────────────────────────────────────────────────────────┐
│  PHASE 1: INTENT PARSING (Ollama Qwen 3B - Local)               │
│  ├── Classify: search_hotel (confidence: 0.95)                  │
│  ├── Extract: destination=Bali, date=2026-07-20, budget=50     │
│  └── Decide: needs web research → route to Venice AI            │
├──────────────────────────────────────────────────────────────────┤
│  PHASE 2: RESEARCH (Venice AI - Cloud)                           │
│  ├── Search web for hotels in Bali under $50/night              │
│  ├── Cross-reference reviews, verify listings                    │
│  └── Return structured recommendations                          │
├──────────────────────────────────────────────────────────────────┤
│  PHASE 3: PRESENTATION                                           │
│  ├── Display top 3-5 options to user                             │
│  └── Ask: "Which one would you like to book?"                   │
├──────────────────────────────────────────────────────────────────┤
│  PHASE 4: USER CONFIRMATION                                      │
│  User: "Book option #2"                                         │
│  ├── Verify permission exists                                    │
│  └── Check budget sufficiency                                    │
├──────────────────────────────────────────────────────────────────┤
│  PHASE 5: EXECUTION (x402 + 1Shot)                               │
│  ├── Prepare booking transaction                                  │
│  ├── Submit via 1Shot relayer (gas sponsorship)                  │
│  ├── Wait for on-chain confirmation                              │
│  └── Deduct from user's delegation budget                        │
├──────────────────────────────────────────────────────────────────┤
│  PHASE 6: NOTIFICATION                                           │
│  └── "✅ Booked! TX: 0x... Enjoy Bali!"                         │
└──────────────────────────────────────────────────────────────────┘
```

## 9.2 Smart Contract: Booking Payment Handler

```solidity
// contracts/BookingHandler.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract BookingHandler is Ownable {
    IERC20 public usdc;

    // Hotel => Booking Price
    mapping(address => uint256) public hotelPrices;
    // User => Hotel => Booking Status
    mapping(address => mapping(address => bool)) public bookings;

    event BookingConfirmed(
        address indexed user,
        address indexed hotel,
        uint256 amount,
        uint256 timestamp
    );

    constructor(address _usdc, address initialOwner) Ownable(initialOwner) {
        usdc = IERC20(_usdc);
    }

    function setHotelPrice(address hotel, uint256 price) external onlyOwner {
        hotelPrices[hotel] = price;
    }

    /**
     * Book a hotel. USDC must be approved via delegation.
     */
    function bookHotel(
        address hotel,
        uint256 amount
    ) external returns (bool) {
        require(hotelPrices[hotel] > 0, "Hotel not registered");
        require(amount >= hotelPrices[hotel], "Insufficient payment");
        require(!bookings[msg.sender][hotel], "Already booked");

        // Transfer USDC from user to this contract
        bool transferred = usdc.transferFrom(msg.sender, address(this), amount);
        require(transferred, "Transfer failed");

        bookings[msg.sender][hotel] = true;

        emit BookingConfirmed(msg.sender, hotel, amount, block.timestamp);
        return true;
    }

    /**
     * Book with delegation (called by agent via relayer)
     */
    function bookWithDelegation(
        address user,
        address hotel
    ) external returns (bool) {
        uint256 price = hotelPrices[hotel];
        require(price > 0, "Hotel not registered");

        bool transferred = usdc.transferFrom(user, address(this), price);
        require(transferred, "Transfer failed");

        bookings[user][hotel] = true;
        emit BookingConfirmed(user, hotel, price, block.timestamp);
        return true;
    }
}
```

## 9.3 Complete Booking API

```typescript
// src/app/api/booking/create/route.ts
import { NextRequest, NextResponse } from "next/server";
import { relayer } from "@/lib/oneshot/relayer";
import { venice } from "@/lib/venice/client";
import { getActivePermission } from "@/lib/delegation/storage";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress, hotelId, amount, checkIn, checkOut } = body;

    // 1. Verify permission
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
        { error: "Exceeds remaining budget" },
        { status: 402 }
      );
    }

    // 3. Verify booking via Venice AI (web search)
    const verification = await venice.chat(
      [
        {
          role: "system",
          content: "Verify this hotel booking is legitimate. Return JSON: { verified: boolean, warnings: string[] }",
        },
        {
          role: "user",
          content: `Verify hotel booking: ID=${hotelId}, Price=$${amount}, Dates=${checkIn} to ${checkOut}`,
        },
      ],
      { enableWebSearch: true }
    );

    // 4. Encode booking transaction
    const bookingData = encodeBookingData(userAddress, hotelId, amountWei);

    // 5. Submit via 1Shot relayer
    const txIdentifier = await relayer.sendTransaction({
      chainId: 8453,
      context: permission.context,
      transaction: {
        to: process.env.NEXT_PUBLIC_BOOKING_CONTRACT as `0x${string}`,
        data: bookingData,
      },
    });

    // 6. Wait for confirmation
    const receipt = await relayer.waitForTransaction(txIdentifier);

    if (receipt.status === "confirmed") {
      // Update remaining budget
      const newRemaining =
        BigInt(permission.remainingBudget) - amountWei;
      permission.remainingBudget = newRemaining.toString();
      localStorage.setItem("sirius_permissions", JSON.stringify([permission]));

      return NextResponse.json({
        success: true,
        transactionHash: receipt.transactionHash,
        remainingBudget: newRemaining.toString(),
      });
    }

    return NextResponse.json(
      { error: "Transaction failed", details: receipt.error },
      { status: 500 }
    );
  } catch (error: any) {
    console.error("Booking error:", error);
    return NextResponse.json(
      { error: error.message ?? "Booking failed" },
      { status: 500 }
    );
  }
}

function encodeBookingData(
  userAddress: string,
  hotelId: string,
  amount: bigint
): `0x${string}` {
  // ABI encode: bookHotel(address hotel, uint256 amount)
  const abi = new (require("ethers").AbiCoder)();
  return abi.encode(
    ["address", "uint256"],
    [hotelId, amount]
  ) as `0x${string}`;
}
```

## 9.4 Booking Status Tracker

```typescript
// src/lib/agent/booking-tracker.ts
export interface BookingRecord {
  id: string;
  hotel: string;
  destination: string;
  checkIn: string;
  checkOut: string;
  amount: number;
  currency: string;
  transactionHash: string;
  status: "pending" | "confirmed" | "cancelled";
  timestamp: number;
}

class BookingTracker {
  private bookings: BookingRecord[] = [];

  constructor() {
    this.load();
  }

  addBooking(booking: BookingRecord): void {
    this.bookings.push(booking);
    this.save();
  }

  updateStatus(id: string, status: BookingRecord["status"]): void {
    const booking = this.bookings.find((b) => b.id === id);
    if (booking) {
      booking.status = status;
      this.save();
    }
  }

  getActiveBookings(): BookingRecord[] {
    return this.bookings.filter((b) => b.status !== "cancelled");
  }

  getUpcomingTrips(): BookingRecord[] {
    const now = new Date();
    return this.bookings.filter(
      (b) =>
        b.status === "confirmed" && new Date(b.checkIn) > now
    );
  }

  private save(): void {
    localStorage.setItem("sirius_bookings", JSON.stringify(this.bookings));
  }

  private load(): void {
    const raw = localStorage.getItem("sirius_bookings");
    if (raw) {
      this.bookings = JSON.parse(raw);
    }
  }
}

export const bookingTracker = new BookingTracker();
```

## 9.5 Booking UI Components

```tsx
// src/components/booking/BookingCard.tsx
interface BookingCardProps {
  option: {
    name: string;
    pricePerNight: number;
    rating: number;
    location: string;
    keyAmenities: string[];
    imageUrl?: string;
  };
  index: number;
  onBook: () => void;
}

export function BookingCard({ option, index, onBook }: BookingCardProps) {
  return (
    <div className="rounded-xl border bg-card overflow-hidden hover:shadow-lg transition-shadow">
      {option.imageUrl && (
        <img
          src={option.imageUrl}
          alt={option.name}
          className="w-full h-48 object-cover"
        />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-semibold text-lg">{option.name}</h3>
          <span className="text-sm text-muted-foreground">
            #{index + 1}
          </span>
        </div>

        <div className="flex items-center gap-4 mb-3 text-sm">
          <span className="flex items-center gap-1">
            ⭐ {option.rating}/10
          </span>
          <span className="flex items-center gap-1">
            💰 ${option.pricePerNight}/night
          </span>
          <span className="flex items-center gap-1">
            📍 {option.location}
          </span>
        </div>

        <div className="flex flex-wrap gap-1 mb-4">
          {option.keyAmenities?.slice(0, 4).map((amenity, i) => (
            <span
              key={i}
              className="px-2 py-1 bg-secondary text-secondary-foreground rounded-full text-xs"
            >
              {amenity}
            </span>
          ))}
        </div>

        <button
          onClick={onBook}
          className="w-full rounded-md bg-primary py-2 text-white hover:bg-primary/90 transition-colors"
        >
          Book This Hotel
        </button>
      </div>
    </div>
  );
}
```

```tsx
// src/components/booking/BookingResults.tsx
"use client";

import { useState } from "react";
import { BookingCard } from "./BookingCard";

interface BookingOption {
  name: string;
  pricePerNight: number;
  rating: number;
  location: string;
  keyAmenities: string[];
  imageUrl?: string;
}

export function BookingResults({ options }: { options: BookingOption[] }) {
  const [bookingStatus, setBookingStatus] = useState<string | null>(null);

  const handleBook = async (index: number) => {
    setBookingStatus(`Booking option #${index + 1}...`);

    try {
      const response = await fetch("/api/booking/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelId: options[index].name,
          amount: options[index].pricePerNight * 3, // 3 nights
          checkIn: "2026-07-20",
          checkOut: "2026-07-23",
        }),
      });

      const data = await response.json();

      if (data.success) {
        setBookingStatus(
          `✅ Booked! Transaction: ${data.transactionHash.slice(0, 10)}...`
        );
      } else {
        setBookingStatus(`❌ ${data.error}`);
      }
    } catch (error: any) {
      setBookingStatus(`❌ Error: ${error.message}`);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Recommended Hotels</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {options.map((option, i) => (
          <BookingCard
            key={i}
            option={option}
            index={i}
            onBook={() => handleBook(i)}
          />
        ))}
      </div>

      {bookingStatus && (
        <div className="rounded-md bg-muted p-3 text-sm">{bookingStatus}</div>
      )}
    </div>
  );
}
```

## 9.6 Complete End-to-End Test

```typescript
// tests/e2e/booking-workflow.test.ts
import { describe, it, expect, beforeAll } from "vitest";

describe("Complete Booking Workflow", () => {
  beforeAll(async () => {
    // 1. Deploy test contracts on anvil
    // 2. Setup test accounts with USDC
    // 3. Initialize smart account
    // 4. Create delegation
  });

  it("should parse Indonesian travel request", async () => {
    const input = "Carikan hotel di Bali tanggal 20 Juli, budget $50 per malam";
    // ... test intent parsing
  });

  it("should research hotels via Venice AI", async () => {
    // ... test hotel research
  });

  it("should present options to user", async () => {
    // ... test option display
  });

  it("should book hotel via 1Shot relayer", async () => {
    // ... test booking transaction
  });

  it("should deduct from delegation budget", async () => {
    // ... test budget deduction
  });

  it("should verify on-chain booking state", async () => {
    // ... verify contract state
  });
});
```

## 9.7 User Dashboard

```tsx
// src/app/page.tsx
"use client";

import { AgentChat } from "@/components/chat/AgentChat";
import { PermissionStatus } from "@/components/delegation/PermissionStatus";
import { OllamaStatus } from "@/components/ollama/OllamaStatus";
import { GasSponsorshipStatus } from "@/components/payment/GasSponsorshipStatus";
import { ConnectWallet } from "@/components/wallet/ConnectWallet";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-secondary/20">
      <div className="container mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-4xl font-bold mb-2">🌌 Sirius</h1>
          <p className="text-muted-foreground">
            Your AI Travel Agent — Autonomous booking with AI + Crypto
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <aside className="space-y-4">
            <ConnectWallet />
            <PermissionStatus />
            <GasSponsorshipStatus />
            <OllamaStatus />
          </aside>

          {/* Main Chat */}
          <section className="lg:col-span-3">
            <AgentChat />
          </section>
        </div>
      </div>
    </main>
  );
}
```

## 9.8 Deliverables Checklist

- [ ] Booking smart contract deployed on Base Sepolia
- [ ] Complete booking API endpoint (`POST /api/booking/create`)
- [ ] Price verification via Venice AI web search
- [ ] Budget checking before transaction submission
- [ ] 1Shot relayer integration for gas sponsorship
- [ ] Transaction confirmation and budget deduction
- [ ] Booking UI with hotel cards and booking button
- [ ] Booking status tracker with localStorage persistence
- [ ] End-to-end booking flow tested manually
- [ ] User dashboard with all components integrated

---

**Next Phase:** [Phase 10 - Testing, Deployment & Security Hardening](phase10.md)
