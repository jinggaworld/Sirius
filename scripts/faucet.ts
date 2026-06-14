import { config } from "dotenv";
import { resolve } from "path";
import { fileURLToPath } from "url";
import { createPublicClient, createWalletClient, http } from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
config({ path: resolve(__dirname, "..", ".env.local") });

const PRIVATE_KEY = process.env.PRIVATE_KEY_WALLET;
if (!PRIVATE_KEY) {
  console.error("❌ PRIVATE_KEY_WALLET not set");
  process.exit(1);
}

const account = privateKeyToAccount(`0x${PRIVATE_KEY.replace(/^0x/, "")}`);
const RPC = process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia.publicnode.com";

const publicClient = createPublicClient({ chain: sepolia, transport: http(RPC) });
const walletClient = createWalletClient({ account, chain: sepolia, transport: http(RPC) });

const MOCK_USDC = "0xb8e57c52bb01054561f01b9cad0bccac71379f84" as const;

const USDC_ABI = [
  { inputs: [], name: "faucet", outputs: [], stateMutability: "nonpayable", type: "function" },
  {
    inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }],
    name: "transfer",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

async function main() {
  // Target recipient (default: deployer sendiri)
  const target = (process.argv[2] || account.address) as `0x${string}`;
  const isSelf = target.toLowerCase() === account.address.toLowerCase();

  console.log("═══════════════════════════════════════");
  console.log("  MockUSDC Faucet (Sepolia)");
  console.log("═══════════════════════════════════════");
  console.log(`  Deployer:  ${account.address}`);
  console.log(`  Recipient: ${target}`);

  // 1. Cek balance deployer sebelum
  const balBefore = await publicClient.readContract({
    address: MOCK_USDC, abi: USDC_ABI, functionName: "balanceOf", args: [account.address],
  });
  console.log(`  Deployer balance before: ${Number(balBefore) / 1_000_000} USDC\n`);

  // 2. Call faucet (mints 1,000 USDC ke deployer)
  console.log("  ⏳ Calling faucet()...");
  const hash = await walletClient.writeContract({
    address: MOCK_USDC, abi: USDC_ABI, functionName: "faucet",
  });
  await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  ✅ faucet() done: ${hash}`);

  // 3. Kalo target beda, transfer dari deployer ke target
  let transferHash: string | null = null;
  if (!isSelf) {
    console.log(`  ⏳ Transferring 1,000 USDC to ${target}...`);
    const amount = BigInt(1_000_000_000); // 1,000 USDC (6 decimals)
    const tx = await walletClient.writeContract({
      address: MOCK_USDC, abi: USDC_ABI, functionName: "transfer",
      args: [target, amount],
    });
    await publicClient.waitForTransactionReceipt({ hash: tx });
    transferHash = tx;
    console.log(`  ✅ Transfer done: ${tx}`);
  }

  // 4. Cek balance akhir
  const balAfter = await publicClient.readContract({
    address: MOCK_USDC, abi: USDC_ABI, functionName: "balanceOf", args: [account.address],
  });
  const targetBal = isSelf ? balAfter : await publicClient.readContract({
    address: MOCK_USDC, abi: USDC_ABI, functionName: "balanceOf", args: [target],
  });

  console.log("\n═══════════════════════════════════════");
  console.log("  ✅ Done!");
  console.log(`  Deployer:  ${Number(balAfter) / 1_000_000} USDC`);
  console.log(`  Recipient: ${Number(targetBal) / 1_000_000} USDC`);
  console.log("═══════════════════════════════════════");
}

main().catch((err) => {
  console.error("\n❌ Failed:", err);
  process.exit(1);
});
