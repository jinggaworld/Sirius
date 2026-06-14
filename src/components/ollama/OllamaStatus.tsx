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

  if (!status) {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm">
        <p className="text-muted-foreground animate-pulse">
          Checking Ollama...
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-4 text-sm">
      <h4 className="mb-2 font-semibold uppercase tracking-wide text-muted-foreground">
        Ollama
      </h4>

      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${
            status.available ? "bg-green-500" : "bg-red-500"
          }`}
        />
        <span>
          {status.available
            ? status.modelLoaded
              ? "✅ Model ready"
              : "⚠️ Model loading..."
            : "❌ Offline"}
        </span>
      </div>

      {status.available && (
        <p className="mt-1 text-xs text-muted-foreground">
          {status.responseTime}ms ·{" "}
          {status.modelLoaded ? "qwen2.5:3b loaded" : "no model"}
        </p>
      )}

      {status.error && (
        <p className="mt-1 text-xs text-red-500">{status.error}</p>
      )}
    </div>
  );
}
