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

  // On mount, check if there's already an active permission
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
      // Convert USDC to raw units (USDC has 6 decimals)
      const rawAmount = (
        Math.round(parseFloat(spendingLimit) * 1_000_000)
      ).toString();

      const permissionRequest = createBasePermissionRequest(
        address,
        smartAccount.address as `0x${string}`,
        rawAmount,
        expiryDays
      );

      // Triggers MetaMask's permission approval UI
      const permission = (await window.ethereum!.request({
        method: "wallet_requestExecutionPermissions",
        params: [permissionRequest],
      })) as PermissionResponse;

      setPermissionContext(permission.context);

      // Persist to localStorage
      const expiresAt =
        Math.floor(Date.now() / 1000) + expiryDays * 24 * 60 * 60;

      const stored: StoredPermission = {
        context: permission.context,
        delegationManager: permission.delegationManager,
        grantedAt: Date.now(),
        expiresAt: expiresAt * 1000, // convert to ms for Date.now() comparison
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
    <div className="rounded-xl border bg-card p-4 space-y-4">
      <div>
        <h3 className="font-semibold">Authorize Sirius Agent</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Grant one-time permission for the AI agent to book on your behalf
          within the limits you set below.
        </p>
      </div>

      <div className="space-y-3">
        {/* Spending limit */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">
            Spending Limit (USDC)
          </label>
          <input
            type="number"
            min={1}
            value={spendingLimit}
            onChange={(e) => setSpendingLimit(e.target.value)}
            disabled={hasPermission}
            className="mt-1 block w-full rounded-md border bg-transparent p-2 text-sm disabled:opacity-50"
          />
        </div>

        {/* Expiry */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">
            Expires In (days)
          </label>
          <input
            type="number"
            min={1}
            max={365}
            value={expiryDays}
            onChange={(e) => setExpiryDays(Number(e.target.value))}
            disabled={hasPermission}
            className="mt-1 block w-full rounded-md border bg-transparent p-2 text-sm disabled:opacity-50"
          />
        </div>

        {/* Action / Result */}
        {!hasPermission ? (
          <button
            onClick={handleGrant}
            disabled={isGranting || !address}
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isGranting ? "Requesting..." : "Grant Permission"}
          </button>
        ) : (
          <div className="rounded-md bg-green-50 p-3 text-xs text-green-800 dark:bg-green-950 dark:text-green-200">
            ✅ Agent authorized! You can now ask Sirius to book travel.
          </div>
        )}

        {error && (
          <p className="text-xs text-red-600">{error}</p>
        )}
      </div>
    </div>
  );
}
