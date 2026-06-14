"use client";

import { useState, useEffect } from "react";
import { checkOllamaHealth, type OllamaHealthStatus } from "@/lib/ollama/health";

export function OllamaStatus() {
  const [status, setStatus] = useState<OllamaHealthStatus | null>(null);

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const result = await checkOllamaHealth();
      if (!cancelled) setStatus(result);
    };

    check();
    const interval = setInterval(check, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="rounded-xl border border-white/10 bg-[#0c0d14]/80 backdrop-blur-sm p-4 card-hover">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-2">
        Ollama
      </h3>

      {!status ? (
        <div className="flex items-center gap-2 text-xs text-white/40">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-white/60" />
          Checking...
        </div>
      ) : (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${status.available ? "bg-[#22d3ee]" : "bg-red-500"} opacity-75`} />
              <span className={`relative inline-flex rounded-full h-2 w-2 ${status.available ? "bg-[#22d3ee]" : "bg-red-500"}`} />
            </span>
            <span className="text-xs text-white/70">
              {status.available
                ? status.modelLoaded
                  ? "Model ready"
                  : "Model loading..."
                : "Offline"}
            </span>
          </div>

          {status.available && (
            <p className="text-[10px] text-white/40 font-mono">
              {status.responseTime}ms · {status.modelLoaded ? "qwen2.5:3b" : "no model"}
            </p>
          )}

          {status.error && (
            <p className="text-[10px] text-red-400">{status.error}</p>
          )}
        </div>
      )}
    </div>
  );
}
