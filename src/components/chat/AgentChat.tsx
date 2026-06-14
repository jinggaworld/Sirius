"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { SiriusAgent } from "@/lib/agent/orchestrator";
import type { BookingTxData } from "@/lib/agent/handlers/booking";
import { ConfirmBooking } from "@/components/booking/ConfirmBooking";
import { Send, Sparkles } from "lucide-react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  bookingTx?: BookingTxData;
}

export function AgentChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [agent] = useState(() => new SiriusAgent(crypto.randomUUID()));
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return;

    const userMessage = input.trim();
    setInput("");
    setIsProcessing(true);

    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage, timestamp: Date.now() },
    ]);

    try {
      const result = await agent.processUserInput(userMessage);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: result.response,
          timestamp: Date.now(),
          bookingTx: (result as any).bookingTx ?? undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "I encountered an unexpected error. Please try again.",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBookingConfirmed = useCallback((txHash: string) => {
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: `✅ **Booking confirmed on-chain!**\n\nTransaction: \`${txHash}\`\n\nEnjoy your trip! 🎉`,
        timestamp: Date.now(),
      },
    ]);
  }, []);

  return (
    <div className="flex h-full flex-col">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 relative">
              <div className="text-5xl animate-float">✨</div>
              <div className="absolute -top-2 -right-2 w-8 h-8 bg-[#6366f1]/10 rounded-full blur-xl" />
            </div>
            <p className="mb-2 text-lg font-medium text-white/80">
              Hi! I&apos;m Sirius
            </p>
            <p className="mb-6 text-sm text-white/40 max-w-sm">
              Your AI travel agent. Tell me where you want to go and I&apos;ll handle the rest.
            </p>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-left text-xs max-w-sm backdrop-blur-sm">
              <p className="mb-2 font-medium text-white/60 uppercase tracking-wider text-[10px]">
                Try saying:
              </p>
              <p className="text-white/70">&quot;Carikan hotel di Bali tanggal 20 Juli, budget $50/malam&quot;</p>
              <p className="mt-2 text-white/70">&quot;How much budget do I have left?&quot;</p>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            } animate-fade-in-up`}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                msg.role === "user"
                  ? "bg-[#6366f1] text-white rounded-tr-sm shadow-[0_4px_12px_rgba(99,102,241,0.2)]"
                  : "bg-white/5 border border-white/10 rounded-tl-sm backdrop-blur-sm"
              }`}
            >
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {msg.content}
              </p>
              <p className="mt-1.5 text-right text-[10px] opacity-40 font-mono">
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            {msg.bookingTx && msg.role === "assistant" && (
              <div className="mt-2 w-full max-w-[85%] animate-fade-in-up">
                <ConfirmBooking
                  bookingTx={msg.bookingTx}
                  onConfirmed={handleBookingConfirmed}
                />
              </div>
            )}
          </div>
        ))}

        {isProcessing && (
          <div className="flex justify-start animate-fade-in-up">
            <div className="rounded-2xl rounded-tl-sm bg-white/5 border border-white/10 px-4 py-3 backdrop-blur-sm">
              <div className="flex gap-1.5">
                <span className="h-2 w-2 animate-bounce rounded-full bg-white/30 [animation-delay:0ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-white/30 [animation-delay:150ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-white/30 [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-white/5 bg-[#0c0d14]/80 backdrop-blur-sm p-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              placeholder="Ask me to plan your trip..."
              disabled={isProcessing}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 pr-10 text-sm text-white placeholder:text-white/30 outline-none transition-all focus:border-[#6366f1]/50 focus:ring-1 focus:ring-[#6366f1]/30 disabled:opacity-50"
            />
            <Sparkles className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
          </div>
          <button
            onClick={handleSend}
            disabled={isProcessing || !input.trim()}
            className="rounded-xl bg-[#6366f1] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4f46e5] hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] disabled:opacity-50 active:scale-[0.98] flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
