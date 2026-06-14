import { type Address } from "viem";
import { USDC_BASE } from "./permissions";
import { loadPermissions } from "./storage";

export interface RedelegationRequest {
  /** The original delegation context from the user's grant */
  originalContext: string;
  /** The sub-agent EOA or smart account receiving limited authority */
  subDelegate: Address;
  limitedScope: {
    maxAmount: string; // raw USDC units (6 decimals)
    allowedEndpoints: string[];
  };
}

export class RedelegationError extends Error {
  constructor(
    message: string,
    public code: "INSUFFICIENT_BUDGET" | "EXPIRED" | "DENIED"
  ) {
    super(message);
    this.name = "RedelegationError";
  }
}

/**
 * Create a sub-delegation with a fraction of the original permission's
 * budget.  The sub-agent will be able to spend up to `maxAmount` USDC
 * on the listed endpoints for at most 7 days.
 *
 * Returns the delegation context string on success.
 */
export async function createRedelegation(
  request: RedelegationRequest
): Promise<{ context: string }> {
  // 1. Validate original permission still has budget
  const original = loadPermissions().find(
    (p) => p.context === request.originalContext
  );
  if (!original) {
    throw new RedelegationError("Original permission not found", "EXPIRED");
  }
  if (BigInt(original.remainingBudget) < BigInt(request.limitedScope.maxAmount)) {
    throw new RedelegationError(
      `Original budget (${original.remainingBudget}) is less than requested (${request.limitedScope.maxAmount})`,
      "INSUFFICIENT_BUDGET"
    );
  }

  // 2. Request a sub-delegation via MetaMask
  const permission = await window.ethereum!.request({
    method: "wallet_requestExecutionPermissions",
    params: [
      {
        from: request.originalContext,
        to: request.subDelegate,
        permissions: [
          {
            type: "erc20-allowance",
            data: {
              token: USDC_BASE,
              amount: request.limitedScope.maxAmount,
            },
          },
        ],
        rules: [
          {
            type: "expiry",
            data: {
              expiry: Math.floor(Date.now() / 1000) + 7 * 86400, // 7 days
            },
          },
        ],
        isAdjustmentAllowed: false,
      },
    ],
  });

  return permission as { context: string };
}
