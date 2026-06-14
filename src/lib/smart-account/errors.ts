export class SmartAccountError extends Error {
  constructor(
    message: string,
    public code: "DEPLOY_FAILED" | "SIGN_FAILED" | "NETWORK_ERROR"
  ) {
    super(message);
    this.name = "SmartAccountError";
  }
}

export function getSmartAccountErrorMessage(error: SmartAccountError): string {
  const messages: Record<string, string> = {
    DEPLOY_FAILED:
      "Smart account deployment failed. Please check your network connection and try again.",
    SIGN_FAILED:
      "Failed to sign the transaction. Please check your wallet connection.",
    NETWORK_ERROR:
      "Network error. Please ensure you are connected to the correct network.",
  };

  return messages[error.code] ?? `Smart account error: ${error.message}`;
}
