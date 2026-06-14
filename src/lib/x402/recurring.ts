import { type Address } from "viem";
import { USDC_BASE } from "@/lib/delegation/permissions";

export interface RecurringPaymentConfig {
  merchant: Address;
  /** Token address (defaults to Base USDC) */
  token?: Address;
  /** Amount per payment in raw units (USDC = 6 decimals) */
  amount: bigint;
  /** Seconds between payments */
  interval: number;
  /** Maximum number of payments before re-authorisation is required */
  maxPayments: number;
  /** Unix timestamp (seconds) for the first payment */
  startTime: number;
}

/**
 * Opens MetaMask to request a recurring-allowance permission.
 * Once granted, the agent can pull `amount` USDC every `interval`
 * seconds up to `maxPayments` times without further user approval.
 *
 * @returns The delegation context string.
 */
export async function setupRecurringPayment(
  config: RecurringPaymentConfig
): Promise<string> {
  const totalAmount = config.amount * BigInt(config.maxPayments);

  const permission = (await window.ethereum!.request({
    method: "wallet_requestExecutionPermissions",
    params: [
      {
        type: "recurring-allowance",
        data: {
          merchant: config.merchant,
          token: config.token ?? USDC_BASE,
          amount: config.amount.toString(),
          total: totalAmount.toString(),
          interval: config.interval,
          maxPayments: config.maxPayments,
        },
      },
    ],
  })) as { context: string };

  return permission.context;
}
