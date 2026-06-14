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

const STORAGE_KEY = "sirius_bookings";

/**
 * Tracks booking records in localStorage so the user can review
 * past and upcoming trips at any time.
 */
class BookingTracker {
  private bookings: BookingRecord[] = [];

  constructor() {
    this.load();
  }

  // ── Write ───────────────────────────────────────────────────────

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

  cancelBooking(id: string): void {
    this.updateStatus(id, "cancelled");
  }

  // ── Read ────────────────────────────────────────────────────────

  getAll(): BookingRecord[] {
    return [...this.bookings];
  }

  getActiveBookings(): BookingRecord[] {
    return this.bookings.filter((b) => b.status !== "cancelled");
  }

  getUpcomingTrips(): BookingRecord[] {
    const now = new Date();
    return this.bookings.filter(
      (b) => b.status === "confirmed" && new Date(b.checkIn) > now
    );
  }

  getPastTrips(): BookingRecord[] {
    const now = new Date();
    return this.bookings.filter(
      (b) => b.status === "confirmed" && new Date(b.checkIn) <= now
    );
  }

  // ── Persistence ─────────────────────────────────────────────────

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.bookings));
    } catch {
      // localStorage full – silently ignore
    }
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.bookings = JSON.parse(raw) as BookingRecord[];
      }
    } catch {
      this.bookings = [];
    }
  }
}

export const bookingTracker = new BookingTracker();
