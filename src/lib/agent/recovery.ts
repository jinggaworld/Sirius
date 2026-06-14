/**
 * Map known error types to user-facing recovery messages.
 * Called when an agent action throws.
 */
export async function recoverFromError(
  error: Error
): Promise<string> {
  const errorType = error.constructor.name;

  switch (errorType) {
    case "OneShotError":
      return (
        "The payment relayer is unavailable. Please try again in a few " +
        "minutes."
      );

    case "X402PaymentError":
      return (
        "There was a payment processing issue. Check your delegation " +
        "budget."
      );

    case "SmartAccountError":
      return (
        "Your smart account is not deployed yet. Please connect your " +
        "wallet first."
      );

    case "RedelegationError":
      return (
        "The sub-agent permission could not be created. Your original " +
        "delegation may not have enough budget."
      );

    default:
      return (
        `I encountered an unexpected issue: ${error.message}. ` +
        "Please try again."
      );
  }
}
