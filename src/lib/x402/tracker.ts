interface PaymentRecord {
  timestamp: number;
  amount: bigint;
  service: string;
  transactionHash: string;
  status: "pending" | "confirmed" | "failed";
}

/**
 * Tracks x402 payment records in localStorage so the agent and
 * user can review historical and daily spend.
 */
class PaymentTracker {
  private readonly STORAGE_KEY = "x402_payments";
  private payments: PaymentRecord[] = [];

  constructor() {
    this.load();
  }

  // ── Write ───────────────────────────────────────────────────────

  async recordPayment(
    amount: bigint,
    service: string,
    txHash: string
  ): Promise<void> {
    this.payments.push({
      timestamp: Date.now(),
      amount,
      service,
      transactionHash: txHash,
      status: "pending",
    });
    this.persist();
  }

  updateStatus(
    txHash: string,
    status: PaymentRecord["status"]
  ): void {
    const record = this.payments.find(
      (p) => p.transactionHash === txHash
    );
    if (record) {
      record.status = status;
      this.persist();
    }
  }

  // ── Read ────────────────────────────────────────────────────────

  /** Total spend for today (UTC). */
  getDailySpend(): bigint {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const start = today.getTime();

    return this.payments
      .filter(
        (p) => p.timestamp >= start && p.status === "confirmed"
      )
      .reduce((sum, p) => sum + p.amount, 0n);
  }

  /** Cumulative spend across all confirmed payments. */
  getTotalSpend(): bigint {
    return this.payments
      .filter((p) => p.status === "confirmed")
      .reduce((sum, p) => sum + p.amount, 0n);
  }

  /** All payments for the current session / stored history. */
  getAll(): PaymentRecord[] {
    return [...this.payments];
  }

  /** Number of pending (unconfirmed) payments. */
  get pendingCount(): number {
    return this.payments.filter((p) => p.status === "pending").length;
  }

  // ── Persistence ─────────────────────────────────────────────────

  private persist(): void {
    try {
      localStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify(this.payments, (_key, value) =>
          typeof value === "bigint" ? value.toString() : value
        )
      );
    } catch {
      // localStorage may be full — silently ignore
    }
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return;
      const parsed: Array<Omit<PaymentRecord, "amount"> & { amount: string }> =
        JSON.parse(raw);
      this.payments = parsed.map((p) => ({ ...p, amount: BigInt(p.amount) }));
    } catch {
      this.payments = [];
    }
  }
}

export const paymentTracker = new PaymentTracker();
