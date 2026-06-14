"use client";

import { useState, useEffect } from "react";

interface FeeDisplay {
  gasPrice: string;
  minFee: string;
  rate: number;
  symbol: string;
}

export function GasSponsorshipStatus() {
  const [feeData, setFeeData] = useState<FeeDisplay | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchFees = async () => {
      try {
        const response = await fetch("/api/oneshot/fees?chainId=11155111");

        if (!response.ok) {
          const err = await response
            .json()
            .catch(() => ({ error: "Unknown error" }));
          throw new Error(err.error ?? `HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!cancelled) {
          setFeeData({
            gasPrice: data.gasPrice,
            minFee: data.minFee,
            rate: data.rate,
            symbol: data.token?.symbol ?? "USDC",
          });
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to fetch fee data",
          );
        }
      }
    };

    fetchFees();
    const interval = setInterval(fetchFees, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 card-hover">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-2">
        1Shot Relayer
      </h3>

      {feeData ? (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-white/40">Gas Price</span>
            <span className="font-medium text-white/70 font-mono">
              {(Number(feeData.gasPrice) / 1e9).toFixed(2)} Gwei
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-white/40">Min Fee</span>
            <span className="font-medium text-white/70 font-mono">
              ${Number(feeData.minFee).toFixed(4)}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-white/40">Rate</span>
            <span className="font-medium text-white/70 font-mono">
              1 {feeData.symbol} = ${feeData.rate.toFixed(2)}
            </span>
          </div>
          <p className="pt-1 text-[10px] text-[#22d3ee]/80">✅ Relayer connected</p>
        </div>
      ) : error ? (
        <div className="space-y-1">
          <p className="text-[11px] text-amber-400/80">
            ⚠️ 1Shot Relayer unavailable
          </p>
          <p className="text-[10px] text-white/40">
            Booking will use MetaMask directly.
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-white/40">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-white/60" />
          Fetching...
        </div>
      )}
    </div>
  );
}
