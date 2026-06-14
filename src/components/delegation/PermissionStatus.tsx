"use client";

import { useState, useEffect } from "react";
import { getActivePermission, revokePermission } from "@/lib/delegation/storage";
import type { StoredPermission } from "@/lib/delegation/permissions";

function formatBudget(raw: string): string {
  return (Number(raw) / 1_000_000).toFixed(2);
}

export function PermissionStatus() {
  const [permission, setPermission] = useState<StoredPermission | null>(null);

  // Re-read on mount and every 10 s so budget updates are reflected
  useEffect(() => {
    const read = () => setPermission(getActivePermission());
    read();
    const id = setInterval(read, 10_000);
    return () => clearInterval(id);
  }, []);

  const handleRevoke = () => {
    if (!permission) return;
    revokePermission(permission.context);
    setPermission(null);
  };

  if (!permission) {
    return (
      <div className="rounded-xl border bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        ⚠️ No active permissions. Authorise the agent above to start booking.
      </div>
    );
  }

  const remaining = Number(permission.remainingBudget);
  const total = Number(permission.spendingLimit);
  const pctUsed = total > 0 ? ((1 - remaining / total) * 100).toFixed(1) : "0";
  const expiresIn = Math.max(
    0,
    Math.floor(
      (permission.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)
    )
  );

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Permission
        </h3>
        <button
          onClick={handleRevoke}
          className="text-xs text-red-500 hover:text-red-700 transition-colors"
        >
          Revoke
        </button>
      </div>

      <div className="space-y-1 text-sm">
        <p className="flex justify-between">
          <span className="text-muted-foreground">Budget</span>
          <span className="font-medium">
            ${formatBudget(permission.remainingBudget)} / $
            {formatBudget(permission.spendingLimit)} USDC
          </span>
        </p>

        {/* Progress bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-500"
            style={{ width: `${Math.min(100, Number(pctUsed))}%` }}
          />
        </div>

        <p className="flex justify-between text-xs text-muted-foreground">
          <span>{pctUsed}% used</span>
          <span>{expiresIn > 0 ? `${expiresIn}d remaining` : "Expiring today"}</span>
        </p>
      </div>
    </div>
  );
}
