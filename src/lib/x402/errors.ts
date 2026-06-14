export class X402PaymentError extends Error {
  constructor(
    message: string,
    public code:
      | "INSUFFICIENT_BUDGET"
      | "DELEGATION_EXPIRED"
      | "PAYMENT_FAILED"
      | "SERVICE_UNAVAILABLE"
  ) {
    super(message);
    this.name = "X402PaymentError";
  }
}

/**
 * Map common error shapes to user-facing messages.
 */
export function handleX402Error(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const err = error as Record<string, unknown>;

    if (err?.status === 402) {
      return "⚠️ Payment required. Ensuring delegation has sufficient funds...";
    }
    if (err?.code === "INSUFFICIENT_BUDGET") {
      return "❌ Insufficient budget. Please top up your permission limit.";
    }
  }

  if (error instanceof X402PaymentError) {
    switch (error.code) {
      case "DELEGATION_EXPIRED":
        return "❌ Permission has expired. Please grant a new permission.";
      case "PAYMENT_FAILED":
        return "❌ Payment failed. Please try again.";
      case "SERVICE_UNAVAILABLE":
        return "❌ Service temporarily unavailable. Please try later.";
      default:
        return `❌ Payment error: ${error.message}`;
    }
  }

  return `❌ Payment error: ${error instanceof Error ? error.message : "Unknown error"}`;
}
