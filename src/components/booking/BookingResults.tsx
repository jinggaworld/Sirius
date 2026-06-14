"use client";

import { useState } from "react";
import { BookingCard, type BookingCardOption } from "./BookingCard";
import { bookingTracker } from "@/lib/agent/booking-tracker";

interface BookingResultsProps {
  options: BookingCardOption[];
}

export function BookingResults({ options }: BookingResultsProps) {
  const [bookingStatus, setBookingStatus] = useState<string | null>(null);

  const handleBook = async (index: number) => {
    const hotel = options[index];
    setBookingStatus(`Booking ${hotel.name}...`);

    try {
      const response = await fetch("/api/booking/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelId: hotel.name,
          amount: hotel.pricePerNight * 3, // 3-night default stay
          checkIn: new Date().toISOString().slice(0, 10),
          checkOut: new Date(Date.now() + 3 * 86400000)
            .toISOString()
            .slice(0, 10),
        }),
      });

      const data = await response.json();

      if (data.success) {
        setBookingStatus(
          `✅ Booked! TX: ${data.transactionHash?.slice(0, 14)}...`
        );

        // Record locally
        bookingTracker.addBooking({
          id: crypto.randomUUID(),
          hotel: hotel.name,
          destination: hotel.location,
          checkIn: "",
          checkOut: "",
          amount: hotel.pricePerNight * 3,
          currency: "USD",
          transactionHash: data.transactionHash ?? "",
          status: "confirmed",
          timestamp: Date.now(),
        });
      } else {
        setBookingStatus(`❌ ${data.error ?? "Booking failed"}`);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      setBookingStatus(`❌ Error: ${msg}`);
    }
  };

  if (options.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
        No hotels found. Try a different destination or budget.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Recommended Hotels</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        <div className="rounded-lg bg-muted p-3 text-sm">{bookingStatus}</div>
      )}
    </div>
  );
}
