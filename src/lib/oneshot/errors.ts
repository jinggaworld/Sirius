export class OneShotError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message);
    this.name = "OneShotError";
  }
}

const MESSAGES: Record<string, string> = {
  TIMEOUT: "Transaction is taking longer than expected. Check back later.",
  INVALID_CONTEXT: "The permission context is invalid or expired.",
  INSUFFICIENT_FUNDS: "Insufficient funds for gas sponsorship.",
  NETWORK_ERROR: "Network error. Please try again.",
  RATE_LIMITED: "Too many requests. Please wait and retry.",
};

export function getOneShotErrorMessage(error: OneShotError): string {
  return MESSAGES[error.code] ?? `Relayer error: ${error.message}`;
}
