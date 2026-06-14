import { type Address } from "viem";

// ── Types ──────────────────────────────────────────────────────────

export interface PermissionRequest {
  from: Address; // User's address
  to: Address; // Session delegate address (agent's smart account)
  permissions: Array<{
    type: string; // e.g. "native-token-allowance" | "erc20-allowance"
    data: {
      token?: Address; // USDC address for ERC-20
      amount: string; // Max spend limit as string (wei)
    };
  }>;
  rules: Array<{
    type: string; // e.g. "expiry", "allowedDestinations"
    data: Record<string, unknown>;
  }>;
  isAdjustmentAllowed?: boolean;
}

export interface PermissionResponse {
  context: string;
  delegationManager: `0x${string}`;
}

export interface StoredPermission {
  context: string;
  delegationManager: `0x${string}`;
  grantedAt: number;
  expiresAt: number;
  spendingLimit: string;
  remainingBudget: string;
}

// ── Constants ──────────────────────────────────────────────────────

/** Sepolia MockUSDC address (deployed for hackathon) */
export const USDC_BASE = "0xb8e57c52bb01054561f01b9cad0bccac71379f84" as Address;

/** 1000 USDC (6 decimals = 1_000_000_000) */
export const DEFAULT_SPENDING_LIMIT = "1000000000";

/** 30 days in seconds */
export const DEFAULT_EXPIRY_SECONDS = 30 * 24 * 60 * 60;

// ── Factory ────────────────────────────────────────────────────────

/**
 * Build a standard permission request for the Sirius agent.
 *
 * @param userAddress      – The user's EOA
 * @param delegateAddress  – The smart account (or agent) receiving permission
 * @param spendingLimit    – Max USDC amount in raw units (6 decimals)
 * @param expiryDays       – How many days until permission expires
 */
export function createBasePermissionRequest(
  userAddress: Address,
  delegateAddress: Address,
  spendingLimit: string = DEFAULT_SPENDING_LIMIT,
  expiryDays: number = 30
): PermissionRequest {
  const expiry = Math.floor(Date.now() / 1000) + expiryDays * 24 * 60 * 60;

  return {
    from: userAddress,
    to: delegateAddress,
    permissions: [
      {
        type: "erc20-allowance",
        data: {
          token: USDC_BASE,
          amount: spendingLimit,
        },
      },
    ],
    rules: [
      {
        type: "expiry",
        data: { expiry },
      },
    ],
    isAdjustmentAllowed: true,
  };
}
