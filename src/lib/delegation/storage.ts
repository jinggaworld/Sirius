import type { StoredPermission } from "./permissions";

const STORAGE_KEY = "sirius_permissions";

// ── Write ──────────────────────────────────────────────────────────

export function savePermission(permission: StoredPermission): void {
  const existing = loadPermissions();
  // Replace a permission with the same context or append
  const idx = existing.findIndex((p) => p.context === permission.context);
  if (idx >= 0) {
    existing[idx] = permission;
  } else {
    existing.push(permission);
  }
  persist(existing);
}

export function updateRemainingBudget(
  context: string,
  spent: bigint
): void {
  const all = loadPermissions();
  const perm = all.find((p) => p.context === context);
  if (!perm) return;
  const remaining = BigInt(perm.remainingBudget) - spent;
  perm.remainingBudget = remaining < 0n ? "0" : remaining.toString();
  persist(all);
}

// ── Read ───────────────────────────────────────────────────────────

export function loadPermissions(): StoredPermission[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredPermission[]) : [];
  } catch {
    return [];
  }
}

/**
 * Return the first permission that hasn't expired and still has budget.
 */
export function getActivePermission(): StoredPermission | null {
  const permissions = loadPermissions();
  const now = Date.now();
  return (
    permissions.find(
      (p) => p.expiresAt > now && Number(p.remainingBudget) > 0
    ) ?? null
  );
}

export function getPermissionByContext(
  context: string
): StoredPermission | null {
  return loadPermissions().find((p) => p.context === context) ?? null;
}

// ── Delete ─────────────────────────────────────────────────────────

export function revokePermission(context: string): void {
  const remaining = loadPermissions().filter(
    (p) => p.context !== context
  );
  persist(remaining);
}

export function clearAllPermissions(): void {
  localStorage.removeItem(STORAGE_KEY);
}

// ── Internal ───────────────────────────────────────────────────────

function persist(permissions: StoredPermission[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(permissions));
}
