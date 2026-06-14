"use client";

export function Footer() {
  return (
    <footer className="relative w-full bg-[#050508] text-white overflow-hidden border-t border-white/5">
      <div className="relative mx-auto w-full max-w-[1300px] px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-white/40 text-xs">
            <span className="text-sm">✨</span>
            <span>Sirius AI Travel Agent</span>
          </div>

          <div className="flex items-center gap-6 sm:gap-8">
            <a
              href="https://sepolia.etherscan.io/address/0xb2acdaf9049256eb7cb3d138cd25cafa70607ed5"
              target="_blank"
              rel="noopener noreferrer"
              className="uppercase tracking-wider text-white/50 hover:text-[#22d3ee] transition-colors duration-200 text-[11px] sm:text-xs"
            >
              (Contract)
            </a>
            <a
              href="#"
              className="uppercase tracking-wider text-white/50 hover:text-[#22d3ee] transition-colors duration-200 text-[11px] sm:text-xs"
            >
              (Docs)
            </a>
            <span className="uppercase tracking-wider text-white/30 text-[11px] sm:text-xs">
              © 2026
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
