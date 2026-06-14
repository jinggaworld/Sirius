export const ONESHOT_CONFIG = {
  mainnet: {
    url: "https://relayer.1shotapi.com/relayers",
    chainId: 8453, // Base
  },
  testnet: {
    url: "https://relayer.testnet.1shotapi.com/relayers",
    chainId: 84532, // Base Sepolia
  },
  pricing: {
    flatFee: 0.01, // $0.01 for small tx
    premium: 0.2, // 20% premium on gas
    minTransaction: 0.01, // Minimum tx value for flat fee
  },
} as const;

export function getRelayerUrl(chainId: number): string {
  return chainId === ONESHOT_CONFIG.testnet.chainId
    ? ONESHOT_CONFIG.testnet.url
    : ONESHOT_CONFIG.mainnet.url;
}
