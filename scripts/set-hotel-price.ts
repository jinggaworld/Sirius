import { config } from "dotenv";
import { resolve } from "path";
import { fileURLToPath } from "url";
import { createPublicClient, createWalletClient, http, parseUnits } from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
config({ path: resolve(__dirname, "..", ".env.local") });

const PK = process.env.PRIVATE_KEY_WALLET;
if (!PK) { console.error("No PK"); process.exit(1); }

const account = privateKeyToAccount(`0x${PK.replace(/^0x/, "")}`);
const RPC = "https://ethereum-sepolia.publicnode.com";

const publicClient = createPublicClient({ chain: sepolia, transport: http(RPC) });
const walletClient = createWalletClient({ account, chain: sepolia, transport: http(RPC) });

const BOOKING = (process.env.NEXT_PUBLIC_BOOKING_CONTRACT ?? "") as `0x${string}`;
const ABI = [
  {
    inputs: [
      { name: "hotel", type: "address" },
      { name: "price", type: "uint256" },
    ],
    name: "setHotelPrice",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

async function main() {
  console.log("Registering hotel price...");
  console.log("BookingHandler:", BOOKING);
  console.log("Deployer:", account.address);

  // Register a dummy hotel with price $60/night (60 USDC = 60_000_000 raw)
  const HOTEL = "0x0000000000000000000000000000000000000000" as const;
  const PRICE = 60_000_000n; // 60 USDC (6 decimals)

  const hash = await walletClient.writeContract({
    address: BOOKING,
    abi: ABI,
    functionName: "setHotelPrice",
    args: [HOTEL, PRICE],
  });
  console.log("Tx:", hash);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("Status:", receipt.status === "success" ? "✅ Success" : "❌ Failed");
}

main().catch(console.error);
