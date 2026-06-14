"use client";

import { useEffect, useState } from "react";
import { useAccount, useBalance } from "wagmi";
import { formatEther } from "viem";
import { useSmartAccount } from "@/hooks/useSmartAccount";
import { getActivePermission } from "@/lib/delegation/storage";
import { bookingTracker, type BookingRecord } from "@/lib/agent/booking-tracker";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { ChevronRight, ArrowRight, TrendingUp, Wallet, Key, CalendarDays, ExternalLink } from "lucide-react";

function formatBudget(raw: string): string {
  return (Number(raw) / 1_000_000).toFixed(2);
}

export default function Dashboard() {
  const { address, isConnected } = useAccount();
  const { address: smartAddress } = useSmartAccount();
  const { data: balance } = useBalance({ address });
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [permission, setPermission] = useState(getActivePermission());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setBookings(bookingTracker.getAll());
    setPermission(getActivePermission());

    const interval = setInterval(() => {
      setBookings(bookingTracker.getAll());
      setPermission(getActivePermission());
    }, 5_000);

    return () => clearInterval(interval);
  }, []);

  if (!mounted) return null;

  const confirmedBookings = bookings.filter((b) => b.status === "confirmed");
  const totalSpent = confirmedBookings.reduce((sum, b) => sum + b.amount, 0);
  const pendingBookings = bookings.filter((b) => b.status === "pending");

  const StatCard = ({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) => (
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 sm:p-5 card-hover">
      <div className="flex items-start justify-between mb-3">
        <div className="rounded-lg bg-[#6366f1]/10 border border-[#6366f1]/20 p-2">
          {icon}
        </div>
        {sub && <span className="text-[10px] text-white/30 font-mono">{sub}</span>}
      </div>
      <p className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">{value}</p>
      <p className="text-xs text-white/40 mt-1">{label}</p>
    </div>
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-[#6366f1]/5 blur-[100px]" />
          <div className="absolute top-[-100px] right-[10%] w-[300px] h-[300px] rounded-full bg-[#22d3ee]/5 blur-[80px]" />
        </div>
        <div className="relative mx-auto w-full max-w-6xl px-4 pt-10 pb-8 sm:pt-14 sm:pb-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-[11px] sm:text-xs font-medium tracking-[0.25em] text-[#22d3ee]/60 uppercase mb-2">
                AI Travel Agent · Sepolia
              </p>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-medium leading-tight text-white">
                Welcome to <span className="text-[#6366f1]">Sirius</span>
              </h1>
              <p className="mt-2 text-sm text-white/50 max-w-xl">
                Your AI travel companion powered by MetaMask Smart Accounts and on-chain payments.
              </p>
            </div>
            <a
              href="/chat"
              className="inline-flex items-center gap-2 rounded-xl bg-[#6366f1] px-5 py-3 text-sm font-medium text-white transition-all hover:bg-[#4f46e5] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] active:scale-[0.98] group"
            >
              Start New Booking
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            icon={<TrendingUp className="w-4 h-4 text-[#6366f1]" />}
            label="Total Bookings"
            value={confirmedBookings.length.toString()}
            sub="all time"
          />
          <StatCard
            icon={<Wallet className="w-4 h-4 text-[#22d3ee]" />}
            label="Total Spent"
            value={`$${totalSpent}`}
            sub="USDC"
          />
          <StatCard
            icon={<CalendarDays className="w-4 h-4 text-[#6366f1]" />}
            label="Pending"
            value={pendingBookings.length.toString()}
          />
          <StatCard
            icon={<Key className="w-4 h-4 text-amber-400" />}
            label="Budget Left"
            value={permission ? `$${formatBudget(permission.remainingBudget)}` : "—"}
            sub={permission ? `${formatBudget(permission.spendingLimit)} limit` : "no permission"}
          />
        </div>
      </div>

      {/* Main content: 2 columns */}
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Left — Recent Bookings */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-white/80">Recent Bookings</h2>
              {bookings.length > 0 && (
                <a href="/chat" className="text-xs text-[#6366f1]/80 hover:text-[#6366f1] transition-colors">
                  View all →
                </a>
              )}
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-8 text-center">
                <div className="text-4xl mb-3">🌌</div>
                <p className="text-sm text-white/60 mb-1">No bookings yet</p>
                <p className="text-xs text-white/40 mb-4">Start a conversation with the AI assistant to plan your trip.</p>
                <a
                  href="/chat"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366f1] px-4 py-2 text-sm font-medium text-white transition-all hover:bg-[#4f46e5]"
                >
                  Go to Assistant
                  <ChevronRight className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <div className="space-y-2">
                {bookings.slice(0, 5).reverse().map((b) => (
                  <a
                    key={b.id}
                    href="/chat"
                    className="block rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 card-hover"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm">🏨</span>
                          <p className="text-sm font-medium text-white/80 truncate">{b.hotel}</p>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                            b.status === "confirmed" ? "bg-[#22d3ee]/10 text-[#22d3ee]" :
                            b.status === "pending" ? "bg-amber-500/10 text-amber-400" :
                            "bg-red-500/10 text-red-400"
                          }`}>
                            {b.status}
                          </span>
                        </div>
                        <p className="text-xs text-white/40">
                          {new Date(b.checkIn).toLocaleDateString()} – {new Date(b.checkOut).toLocaleDateString()} · {b.destination}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-medium text-white/80">${b.amount}</p>
                        {b.transactionHash && (
                          <p className="text-[10px] text-white/30 font-mono truncate max-w-[100px]">
                            {b.transactionHash.slice(0, 10)}...
                          </p>
                        )}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Right — Wallet & Quick Actions */}
          <div className="space-y-3">
            {/* Wallet card */}
            <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 card-hover">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-3">
                Wallet
              </h3>

              {!isConnected ? (
                <ConnectButton.Custom>
                  {({ openConnectModal }) => (
                    <button
                      onClick={openConnectModal}
                      className="w-full rounded-lg bg-[#6366f1] py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4f46e5] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)]"
                    >
                      Connect MetaMask
                    </button>
                  )}
                </ConnectButton.Custom>
              ) : (
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22d3ee] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22d3ee]" />
                    </span>
                    <span className="text-xs font-medium text-[#22d3ee]">Connected</span>
                  </div>

                  <div className="rounded-lg bg-white/5 p-2.5 border border-white/5">
                    <p className="text-[10px] text-white/40 uppercase tracking-wider">EOA</p>
                    <p className="font-mono text-xs text-white/70 truncate">{address}</p>
                  </div>

                  {smartAddress && (
                    <div className="rounded-lg bg-[#6366f1]/10 border border-[#6366f1]/20 p-2.5">
                      <p className="text-[10px] text-[#6366f1]/80 uppercase tracking-wider">Smart Account</p>
                      <p className="font-mono text-xs text-[#6366f1] truncate">{smartAddress}</p>
                    </div>
                  )}

                  <div className="rounded-lg bg-white/5 p-2.5 border border-white/5">
                    <p className="text-[10px] text-white/40 uppercase tracking-wider">Balance</p>
                    <p className="text-base font-semibold text-white">
                      {balance ? `${Number(formatEther(balance.value)).toFixed(4)} ${balance.symbol}` : "0 ETH"}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 card-hover">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-3">
                Quick Actions
              </h3>
              <div className="space-y-2">
                <a
                  href="/chat"
                  className="flex items-center gap-3 rounded-lg bg-white/5 p-3 border border-white/5 hover:bg-white/10 transition-all text-sm group"
                >
                  <span className="text-lg">✨</span>
                  <div className="flex-1">
                    <p className="text-white/80 font-medium">AI Assistant</p>
                    <p className="text-[10px] text-white/40">Search, plan & book travel</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60 transition-colors" />
                </a>
                <a
                  href="/chat"
                  className="flex items-center gap-3 rounded-lg bg-white/5 p-3 border border-white/5 hover:bg-white/10 transition-all text-sm group"
                >
                  <span className="text-lg">🏨</span>
                  <div className="flex-1">
                    <p className="text-white/80 font-medium">New Booking</p>
                    <p className="text-[10px] text-white/40">Start a new hotel booking</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60 transition-colors" />
                </a>
                <a
                  href={`https://sepolia.etherscan.io/address/${process.env.NEXT_PUBLIC_USDC_CONTRACT || "0xb8e57c52bb01054561f01b9cad0bccac71379f84"}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-lg bg-white/5 p-3 border border-white/5 hover:bg-white/10 transition-all text-sm group"
                >
                  <span className="text-lg">💧</span>
                  <div className="flex-1">
                    <p className="text-white/80 font-medium">Get MockUSDC</p>
                    <p className="text-[10px] text-white/40">Call faucet on Etherscan</p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-white/30 group-hover:text-white/60 transition-colors" />
                </a>
              </div>
            </div>

            {/* Contract Info */}
            <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-2">
                Network
              </h3>
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/40">Sepolia</span>
                <span className="font-mono text-white/50">Chain 11155111</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="text-white/40">MockUSDC</span>
                <a
                  href={`https://sepolia.etherscan.io/address/${process.env.NEXT_PUBLIC_USDC_CONTRACT || "0xb8e57c52bb01054561f01b9cad0bccac71379f84"}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[#6366f1]/70 hover:text-[#6366f1] transition-colors truncate max-w-[120px]"
                >
                  {`${(process.env.NEXT_PUBLIC_USDC_CONTRACT || "0xb8e57c52bb01054561f01b9cad0bccac71379f84").slice(0, 14)}...`}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
