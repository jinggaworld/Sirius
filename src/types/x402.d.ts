/* ── Module augmentation for @metamask/smart-accounts-kit/experimental ── */

declare module "@metamask/smart-accounts-kit/experimental" {
  export function createx402DelegationProvider(opts: {
    account: unknown;
    delegationFilter?: (del: { remainingAmount: bigint }) => boolean;
  }): unknown;
}
