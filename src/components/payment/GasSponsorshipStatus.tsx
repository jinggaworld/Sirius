"use client";

import { useState, useEffect } from "react";
import { relayer } from "@/lib/oneshot/relayer";

interface FeeDisplay {
  gasPrice: string;
  sponsorshipFee: string;
}

export function GasSponsorshipStatus() {
  const [feeData, setFeeData] = useState<FeeDisplay | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchFees = async () => {
      try {
        const data = await relayer.getFeeData(8453); // Base
        if (!cancelled) {
          setFeeData({
            gasPrice: data.gasPrice,
            sponsorshipFee: data.sponsorshipFee,
          });
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to fetch fee data"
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
    <div className="rounded-xl border bg-card p-4 text-sm">
      <h4 className="mb-2 font-semibold uppercase tracking-wide text-muted-foreground">
        1Shot Relayer
      </h4>

      {feeData ? (
        <div className="space-y-1 text-muted-foreground">
          <p className="flex justify-between">
            <span>Gas Price</span>
            <span className="font-medium text-foreground">
              {(+feeData.gasPrice / 1e9).toFixed(2)} Gwei
            </span>
          </p>
          <p className="flex justify-between">
            <span>Sponsorship Fee</span>
            <span className="font-medium text-foreground">
              ${(+feeData.sponsorshipFee).toFixed(4)}
            </span>
          </p>
          <p className="pt-1 text-xs text-green-600">✅ Relayer connected</p>
        </div>
      ) : error ? (
        <div className="space-y-1">
          <p className="text-xs text-amber-600">⚠️ {error}</p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground animate-pulse">
          Fetching fee data...
        </p>
      )}
    </div>
  );
}
