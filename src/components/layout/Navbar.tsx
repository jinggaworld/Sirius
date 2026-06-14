"use client";

import { useState, useRef } from "react";
import { Menu, ChevronDown, X } from "lucide-react";

const NAV_ITEMS: { label: string; href: string; external?: boolean }[] = [
  { label: "Dashboard", href: "/" },
  { label: "Assistant", href: "/chat" },
  { label: "Docs", href: "/docs" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const productsDropdownTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [productsDropdown, setProductsDropdown] = useState(false);

  const desktopItemClass = (active: boolean) =>
    `text-sm no-underline transition-colors duration-200 text-center ${
      active
        ? "text-white font-semibold"
        : "text-white/70 hover:text-[#22d3ee] font-normal"
    }`;

  return (
    <header className="fixed top-0 left-0 w-full backdrop-blur-lg bg-black/50 border-b border-white/5 flex items-center justify-center min-h-[72px] z-[1000]">
      <div className="w-full max-w-[1440px] flex items-center justify-between lg:px-12 md:px-8 sm:px-4 px-4 min-h-[72px]">
        {/* Logo */}
        <a href="/" className="flex items-center gap-3 select-none cursor-pointer group">
          <img src="/assets/logo.png" alt="Sirius Logo" className="h-8 w-auto" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-semibold tracking-tight text-white">Sirius</span>
            <span className="hidden sm:inline text-[10px] uppercase tracking-[0.2em] text-[#22d3ee]/70 font-medium">
              AI Travel
            </span>
          </div>
        </a>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex flex-1 justify-center items-center gap-8 xl:gap-12">            {NAV_ITEMS.map((item) =>
              item.external ? (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={desktopItemClass(false)}
                >
                  {item.label}
                </a>
              ) : (
                <a key={item.label} href={item.href} className={desktopItemClass(item.href === "/" ? true : false)}>
                  {item.label}
                </a>
              )
            )}

          {/* Products Dropdown (Fradium style) */}
          <div
            className="relative"
            onMouseEnter={() => {
              clearTimeout(productsDropdownTimeout.current);
              setProductsDropdown(true);
            }}
            onMouseLeave={() => {
              productsDropdownTimeout.current = setTimeout(() => setProductsDropdown(false), 200);
            }}
          >
            <button
              className="flex items-center gap-1 text-sm no-underline transition-colors duration-200 text-white/70 hover:text-[#22d3ee] font-normal"
              onClick={() => setProductsDropdown((v) => !v)}
              type="button"
            >
              Products <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {productsDropdown && (
              <div
                className="absolute top-full left-0 mt-0 w-56 bg-black/90 backdrop-blur-lg border border-white/10 rounded-lg z-50 flex flex-col py-2 shadow-xl"
                onMouseEnter={() => {
                  clearTimeout(productsDropdownTimeout.current);
                  setProductsDropdown(true);
                }}
                onMouseLeave={() => {
                  productsDropdownTimeout.current = setTimeout(() => setProductsDropdown(false), 200);
                }}
              >
                <a href="/" className="px-4 py-2.5 text-white/80 hover:bg-white/5 hover:text-[#22d3ee] text-sm transition-colors rounded-md">
                  🌌 Sirius Agent
                </a>
                <a href="/" className="px-4 py-2.5 text-white/80 hover:bg-white/5 hover:text-[#22d3ee] text-sm transition-colors rounded-md">
                  🏨 Hotel Booking
                </a>
                <a href="/" className="px-4 py-2.5 text-white/80 hover:bg-white/5 hover:text-[#22d3ee] text-sm transition-colors rounded-md">
                  🔐 Smart Account
                </a>
              </div>
            )}
          </div>
        </nav>

        {/* Right side */}
        <div className="hidden lg:flex items-center gap-3">
          <a
            href="https://sepolia.etherscan.io/address/0xb2acdaf9049256eb7cb3d138cd25cafa70607ed5"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-white/50 hover:text-[#22d3ee] transition-colors font-mono"
          >
            Sepolia
          </a>
        </div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="lg:hidden relative z-50 p-2 text-white hover:text-[#22d3ee] transition-colors"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile slide-out panel */}
      <div
        className={`fixed top-0 right-0 z-50 h-full w-[85%] sm:w-[350px] bg-[#0c0d14]/95 backdrop-blur-xl border-l border-white/10 transform transition-transform duration-300 ease-in-out lg:hidden ${
          mobileOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Mobile header */}
          <div className="border-b border-white/10 p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/assets/logo.png" alt="Sirius Logo" className="h-7 w-auto" />
              <span className="text-white font-semibold">Sirius</span>
            </div>
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1 text-white/60 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Mobile nav */}
          <div className="flex-1 overflow-auto py-4">
            <nav className="flex flex-col px-4 gap-1">
              {NAV_ITEMS.map((item) =>
                item.external ? (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center py-3 px-3 rounded-md hover:bg-white/5 text-white font-medium transition-colors"
                  >
                    {item.label}
                  </a>
                ) : (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center py-3 px-3 rounded-md hover:bg-white/5 text-white font-medium transition-colors"
                  >
                    {item.label}
                  </a>
                )
              )}

              {/* Products section mobile */}
              <div className="mt-2 pt-2 border-t border-white/5">
                <p className="px-3 py-2 text-[10px] uppercase tracking-widest text-white/40 font-medium">
                  Products
                </p>
                <a href="/" onClick={() => setMobileOpen(false)} className="flex items-center py-3 px-3 rounded-md hover:bg-white/5 text-white/80 hover:text-white transition-colors text-sm gap-2">
                  🌌 Sirius Agent
                </a>
                <a href="/" onClick={() => setMobileOpen(false)} className="flex items-center py-3 px-3 rounded-md hover:bg-white/5 text-white/80 hover:text-white transition-colors text-sm gap-2">
                  🏨 Hotel Booking
                </a>
                <a href="/" onClick={() => setMobileOpen(false)} className="flex items-center py-3 px-3 rounded-md hover:bg-white/5 text-white/80 hover:text-white transition-colors text-sm gap-2">
                  🔐 Smart Account
                </a>
              </div>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
