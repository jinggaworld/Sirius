import { type Address, type Hex } from "viem";
import { OneShotError } from "./errors";
import { getRelayerUrl } from "./config";

// ── Types ──────────────────────────────────────────────────────────

export interface FeeData {
  gasPrice: string;
  sponsorshipFee: string;
  estimatedTotalGas: string;
  currency: "USDC" | "ETH";
}

export interface TransactionParams {
  chainId: number;
  context: string; // EIP-7710 delegation context
  transaction: {
    to: Address;
    data: Hex;
    value?: string;
  };
}

export interface TransactionStatus {
  status: "pending" | "confirmed" | "failed";
  transactionHash: `0x${string}` | null;
  blockNumber: number | null;
  error?: string;
}

// ── Client ─────────────────────────────────────────────────────────

class OneShotRelayer {
  private baseUrl: string;

  constructor(url?: string) {
    this.baseUrl =
      url ?? process.env.ONESHOT_RELAYER_URL ?? getRelayerUrl(8453);
  }

  // ── Fee data ─────────────────────────────────────────────────────

  async getFeeData(chainId: number): Promise<FeeData> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_getFeeData",
        params: [{ chainId }],
      }),
    });

    if (!response.ok) {
      throw new OneShotError(
        `Fee data request failed: ${response.status}`,
        "NETWORK_ERROR"
      );
    }

    const json = await response.json();

    if (json.error) {
      throw new OneShotError(
        json.error.message ?? "Fee data unavailable",
        String(json.error.code ?? "UNKNOWN")
      );
    }

    return json.result as FeeData;
  }

  // ── Submit transaction ───────────────────────────────────────────

  async sendTransaction(params: TransactionParams): Promise<string> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_send7710Transaction",
        params: [params],
      }),
    });

    const json = await response.json();

    if (json.error) {
      throw new OneShotError(
        json.error.message ?? "Transaction submission failed",
        String(json.error.code ?? "SUBMIT_FAILED")
      );
    }

    return json.result as string;
  }

  // ── Poll status ──────────────────────────────────────────────────

  async getStatus(txIdentifier: string): Promise<TransactionStatus> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "relayer_getStatus",
        params: [{ identifier: txIdentifier }],
      }),
    });

    const json = await response.json();

    if (json.error) {
      throw new OneShotError(
        json.error.message ?? "Status check failed",
        String(json.error.code ?? "STATUS_FAILED")
      );
    }

    return json.result as TransactionStatus;
  }

  // ── Wait for confirmation ────────────────────────────────────────

  /**
   * Poll until the transaction is confirmed or the timeout is reached.
   *
   * @param txIdentifier – Identifier returned by `sendTransaction`.
   * @param maxWaitMs    – Maximum time to wait in ms (default 60 s).
   * @param pollIntervalMs – Time between polls in ms (default 2 s).
   */
  async waitForTransaction(
    txIdentifier: string,
    maxWaitMs: number = 60_000,
    pollIntervalMs: number = 2_000
  ): Promise<TransactionStatus> {
    const deadline = Date.now() + maxWaitMs;

    while (Date.now() < deadline) {
      const status = await this.getStatus(txIdentifier);

      if (status.status === "confirmed" || status.status === "failed") {
        return status;
      }

      await new Promise((r) => setTimeout(r, pollIntervalMs));
    }

    throw new OneShotError("Transaction wait timeout", "TIMEOUT");
  }
}

export const relayer = new OneShotRelayer();
