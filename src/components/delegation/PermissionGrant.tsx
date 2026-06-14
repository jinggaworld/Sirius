"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useSmartAccount } from "@/hooks/useSmartAccount";
import { getActivePermission } from "@/lib/delegation/storage";
import {
  createBasePermissionRequest,
  type PermissionResponse,
  type StoredPermission,
} from "@/lib/delegation/permissions";
import { savePermission } from "@/lib/delegation/storage";

export function PermissionGrant() {
  const { address } = useAccount();
  const { smartAccount } = useSmartAccount();
  const [spendingLimit, setSpendingLimit] = useState("100");
  const [expiryDays, setExpiryDays] = useState(30);
  const [isGranting, setIsGranting] = useState(false);
  const [permissionContext, setPermissionContext] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const active = getActivePermission();
    if (active) {
      setPermissionContext(active.context);
    }
  }, []);

  const handleGrant = async () => {
    if (!address || !smartAccount) return;

    setIsGranting(true);
    setError(null);

    try {
      const rawAmount = (
        Math.round(parseFloat(spendingLimit) * 1_000_000)
      ).toString();

      const permissionRequest = createBasePermissionRequest(
        address,
        smartAccount.address as `0x${string}`,
        rawAmount,
        expiryDays
      );

      const permission = (await window.ethereum!.request({
        method: "wallet_requestExecutionPermissions",
        params: [permissionRequest],
      })) as PermissionResponse;

      setPermissionContext(permission.context);

      const expiresAt =
        Math.floor(Date.now() / 1000) + expiryDays * 24 * 60 * 60;

      const stored: StoredPermission = {
        context: permission.context,
        delegationManager: permission.delegationManager,
        grantedAt: Date.now(),
        expiresAt: expiresAt * 1000,
        spendingLimit: rawAmount,
        remainingBudget: rawAmount,
      };

      savePermission(stored);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Permission request was denied.";
      setError(message);
      console.error("Permission grant failed:", err);
    } finally {
      setIsGranting(false);
    }
  };

  const hasPermission = !!permissionContext;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 space-y-3 card-hover">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
        Authorization
      </h3>

      <div className="space-y-3">
        {!hasPermission ? (
          <>
            <p className="text-xs text-white/50 leading-relaxed">
              Grant one-time permission for the AI agent to book on your behalf.
            </p>

            <div>
              <label className="text-[10px] font-medium text-white/40 uppercase tracking-wider">
                Spending Limit (USDC)
              </label>
              <input
                type="number"
                min={1}
                value={spendingLimit}
                onChange={(e) => setSpendingLimit(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-white/10 bg-white/5 p-2 text-sm text-white placeholder:text-white/30 focus:border-[#6366f1]/50 focus:outline-none focus:ring-1 focus:ring-[#6366f1]/30 transition-colors"
              />
            </div>

            <div>
              <label className="text-[10px] font-medium text-white/40 uppercase tracking-wider">
                Expires In (days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={expiryDays}
                onChange={(e) => setExpiryDays(Number(e.target.value))}
                className="mt-1 block w-full rounded-lg border border-white/10 bg-white/5 p-2 text-sm text-white placeholder:text-white/30 focus:border-[#6366f1]/50 focus:outline-none focus:ring-1 focus:ring-[#6366f1]/30 transition-colors"
              />
            </div>

            <button
              onClick={handleGrant}
              disabled={isGranting || !address}
              className="w-full rounded-lg bg-[#6366f1] py-2 text-sm font-medium text-white transition-all hover:bg-[#4f46e5] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] disabled:opacity-50 active:scale-[0.98]"
            >
              {isGranting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Requesting...
                </span>
              ) : (
                "Grant Permission"
              )}
            </button>
          </>
        ) : (
          <div className="rounded-lg bg-[#22d3ee]/10 border border-[#22d3ee]/20 p-3">
            <div className="flex items-center gap-2 mb-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22d3ee] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22d3ee]" />
              </span>
              <p className="text-xs font-medium text-[#22d3ee]">Agent Authorized</p>
            </div>
            <p className="text-[11px] text-white/50">Ask Sirius to book travel.</p>
          </div>
        )}

        {error && (
          <p className="rounded-lg bg-red-500/10 border border-red-500/20 p-2 text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
