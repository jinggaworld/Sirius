"use client";

import { useState, useEffect } from "react";
import { getActivePermission, revokePermission } from "@/lib/delegation/storage";
import type { StoredPermission } from "@/lib/delegation/permissions";

function formatBudget(raw: string): string {
  return (Number(raw) / 1_000_000).toFixed(2);
}

export function PermissionStatus() {
  const [permission, setPermission] = useState<StoredPermission | null>(null);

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
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
        <p className="text-xs text-amber-400/80">
          ⚠️ No active permissions. Authorize above to start booking.
        </p>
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
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 space-y-3 card-hover">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
          Permission
        </h3>
        <button
          onClick={handleRevoke}
          className="text-[10px] text-red-400 hover:text-red-300 transition-colors uppercase tracking-wider"
        >
          Revoke
        </button>
      </div>

      <div className="space-y-2 text-sm">
        <p className="flex justify-between text-xs">
          <span className="text-white/40">Budget</span>
          <span className="font-medium text-white/80">
            ${formatBudget(permission.remainingBudget)} / $
            {formatBudget(permission.spendingLimit)} USDC
          </span>
        </p>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#6366f1] transition-all duration-500"
            style={{ width: `${Math.min(100, Number(pctUsed))}%` }}
          />
        </div>

        <p className="flex justify-between text-[10px] text-white/40">
          <span>{pctUsed}% used</span>
          <span>{expiresIn > 0 ? `${expiresIn}d remaining` : "Expiring today"}</span>
        </p>
      </div>
    </div>
  );
}
