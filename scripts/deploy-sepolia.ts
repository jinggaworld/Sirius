import { config } from "dotenv";
import { resolve } from "path";
import { readFileSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { createPublicClient, createWalletClient, http, parseEther } from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import solc from "solc";

// Load .env.local
const __dirname = fileURLToPath(new URL(".", import.meta.url));
config({ path: resolve(__dirname, "..", ".env.local") });

// ── Config ───────────────────────────────────────────────────────

const PRIVATE_KEY = process.env.PRIVATE_KEY_WALLET;
if (!PRIVATE_KEY) {
  console.error("❌ PRIVATE_KEY_WALLET not set in .env.local");
  process.exit(1);
}

// ── Clients ──────────────────────────────────────────────────────

const account = privateKeyToAccount(`0x${PRIVATE_KEY.replace(/^0x/, "")}`);
const SEPOLIA_RPC =
  process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia.publicnode.com";

const publicClient = createPublicClient({
  chain: sepolia,
  transport: http(SEPOLIA_RPC),
});

const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http(SEPOLIA_RPC),
});

// ── Solc Compile ─────────────────────────────────────────────────

interface SolcInput {
  language: string;
  sources: Record<string, { content: string }>;
  settings: {
    optimizer: { enabled: boolean; runs: number };
    outputSelection: Record<string, Record<string, string[]>>;
  };
}

interface SolcOutput {
  contracts: Record<string, Record<string, { abi: unknown[]; evm: { bytecode: { object: string } } }>>;
  errors?: { severity: string; message: string }[];
}

function findImports(path: string): { contents: string } | { error: string } {
  const nodeModulesPath = resolve("node_modules", path);
  if (existsSync(nodeModulesPath)) {
    return { contents: readFileSync(nodeModulesPath, "utf8") };
  }
  const contractsPath = resolve("contracts", path);
  if (existsSync(contractsPath)) {
    return { contents: readFileSync(contractsPath, "utf8") };
  }
  return { error: `File not found: ${path}` };
}

function compileContract(sourcePath: string): SolcOutput {
  const source = readFileSync(sourcePath, "utf8");

  const input: SolcInput = {
    language: "Solidity",
    sources: {
      [sourcePath]: { content: source },
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode.object"],
        },
      },
    },
  };

  const output = JSON.parse(
    solc.compile(JSON.stringify(input), { import: findImports }),
  ) as SolcOutput;

  if (output.errors) {
    const errors = output.errors.filter((e) => e.severity === "error");
    if (errors.length > 0) {
      throw new Error(
        `Compilation errors:\n${errors.map((e) => e.message).join("\n")}`,
      );
    }
  }

  return output;
}

// ── Deploy ───────────────────────────────────────────────────────

async function deployContract(
  bytecode: string,
  abi: unknown[],
  args: unknown[] = [],
): Promise<`0x${string}`> {
  const hash = await walletClient.deployContract({
    abi,
    bytecode: bytecode as `0x${string}`,
    args,
  });

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (!receipt.contractAddress) {
    throw new Error("Deploy failed: no contract address");
  }

  console.log(`  Tx: ${hash}`);
  console.log(`  Address: ${receipt.contractAddress}`);
  return receipt.contractAddress;
}

// ── Main ─────────────────────────────────────────────────────────

async function main() {
  const deployer = account.address;
  const balance = await publicClient.getBalance({ address: deployer });
  console.log("═══════════════════════════════════════");
  console.log("  Sirius Contract Deployer (Sepolia)");
  console.log("═══════════════════════════════════════");
  console.log(`  Deployer: ${deployer}`);
  console.log(`  Balance:  ${Number(balance) / 1e18} ETH`);

  if (balance < parseEther("0.01")) {
    console.warn("\n⚠️  Low ETH balance! Get Sepolia ETH from a faucet.\n");
  }

  // 1. Compile contracts
  console.log("\n📄 Compiling MockUSDC...");
  const mockUsdcOutput = compileContract("contracts/MockUSDC.sol");
  const mockUsdcContract =
    mockUsdcOutput.contracts["contracts/MockUSDC.sol"]["MockUSDC"];

  console.log("📄 Compiling BookingHandler...");
  const bookingOutput = compileContract("contracts/BookingHandler.sol");
  const bookingContract =
    bookingOutput.contracts["contracts/BookingHandler.sol"]["BookingHandler"];

  // 2. Deploy MockUSDC
  console.log("\n🚀 Deploying MockUSDC...");
  const usdcAddress = await deployContract(
    `0x${mockUsdcContract.evm.bytecode.object}`,
    mockUsdcContract.abi,
  );

  // 3. Deploy BookingHandler
  console.log("\n🚀 Deploying BookingHandler...");
  const bookingAddress = await deployContract(
    `0x${bookingContract.evm.bytecode.object}`,
    bookingContract.abi,
    [usdcAddress, deployer],
  );

  // 4. Summary
  console.log("\n═══════════════════════════════════════");
  console.log("  ✅ Deployment Complete!");
  console.log("═══════════════════════════════════════");
  console.log(`  MockUSDC:        ${usdcAddress}`);
  console.log(`  BookingHandler:  ${bookingAddress}`);
  console.log("═══════════════════════════════════════\n");
  console.log("Add these to .env.local:\n");
  console.log(`NEXT_PUBLIC_USDC_CONTRACT=${usdcAddress}`);
  console.log(`NEXT_PUBLIC_BOOKING_CONTRACT=${bookingAddress}`);
}

main().catch((err) => {
  console.error("\n❌ Deploy failed:", err);
  process.exit(1);
});
