import { type Address, type Hex } from "viem";
import { OneShotError } from "./errors";
import { getRelayerUrl } from "./config";

// ── Types ──────────────────────────────────────────────────────────

export interface FeeData {
  chainId: string;
  token: {
    address: Address;
    decimals: number;
    symbol: string;
    name: string;
  };
  rate: number;
  minFee: string;
  expiry: number;
  gasPrice: string;
  feeCollector: Address;
  targetAddress: Address;
  context: string;
}

export interface TransactionParams {
  chainId: number;
  payment?: {
    type: "token" | "sponsored";
    address?: Address;
  };
  to: Address;
  data: Hex;
  value?: string;
  taskId?: string;
}

export interface TransactionStatus {
  id: string;
  chainId: string;
  createdAt: number;
  /** Numeric status: 200 = confirmed, others = failed */
  status: number;
  receipt?: {
    blockHash?: string;
    blockNumber?: string;
    gasUsed?: string;
    transactionHash?: `0x${string}`;
  };
  error?: string;
}

// ── Constants ──────────────────────────────────────────────────────

/** USDC address on Sepolia */
const USDC_BASE = "0xb8e57c52bb01054561f01b9cad0bccac71379f84";

/** Status codes from 1Shot API */
const STATUS_CONFIRMED = 200;
const STATUS_PENDING = 201;
const STATUS_FAILED = 500;

// ── Client ─────────────────────────────────────────────────────────

class OneShotRelayer {
  private baseUrl: string;

  constructor(url?: string) {
    this.baseUrl =
      url ?? process.env.ONESHOT_RELAYER_URL ?? getRelayerUrl(11155111);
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
        params: [
          {
            chainId: String(chainId),
            token: USDC_BASE,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new OneShotError(
        `Fee data request failed: ${response.status}`,
        "NETWORK_ERROR",
      );
    }

    const json = await response.json();

    if (json.error) {
      throw new OneShotError(
        json.error.message ?? "Fee data unavailable",
        String(json.error.code ?? "UNKNOWN"),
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
        method: "relayer_sendTransaction",
        params: [
          {
            chainId: String(params.chainId),
            payment: params.payment ?? {
              type: "sponsored",
            },
            to: params.to,
            data: params.data,
            ...(params.value && { value: params.value }),
          },
        ],
      }),
    });

    const json = await response.json();

    if (json.error) {
      throw new OneShotError(
        json.error.message ?? "Transaction submission failed",
        String(json.error.code ?? "SUBMIT_FAILED"),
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
        params: [{ id: txIdentifier, logs: true }],
      }),
    });

    const json = await response.json();

    if (json.error) {
      throw new OneShotError(
        json.error.message ?? "Status check failed",
        String(json.error.code ?? "STATUS_FAILED"),
      );
    }

    return json.result as TransactionStatus;
  }

  // ── Wait for confirmation ────────────────────────────────────────

  /**
   * Poll until the transaction is confirmed or the timeout is reached.
   *
   * The 1Shot API returns numeric status codes:
   * - 200 = confirmed
   * - 201 = pending
   * - 500 = failed
   *
   * @param txIdentifier – Identifier returned by `sendTransaction`.
   * @param maxWaitMs    – Maximum time to wait in ms (default 60 s).
   * @param pollIntervalMs – Time between polls in ms (default 2 s).
   */
  async waitForTransaction(
    txIdentifier: string,
    maxWaitMs: number = 60_000,
    pollIntervalMs: number = 2_000,
  ): Promise<TransactionStatus> {
    const deadline = Date.now() + maxWaitMs;

    while (Date.now() < deadline) {
      const status = await this.getStatus(txIdentifier);

      if (status.status === STATUS_CONFIRMED) {
        return status;
      }

      if (status.status === STATUS_FAILED) {
        return status;
      }

      await new Promise((r) => setTimeout(r, pollIntervalMs));
    }

    throw new OneShotError("Transaction wait timeout", "TIMEOUT");
  }
}

export const relayer = new OneShotRelayer();
