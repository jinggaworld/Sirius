interface MemoryEntry {
  key: string;
  value: unknown;
  timestamp: number;
  ttl: number; // ms
}

/**
 * Simple in-memory key-value store with TTL expiry.
 * Used to retain conversation facts across agent turns.
 */
class AgentMemory {
  private store: Map<string, MemoryEntry> = new Map();

  set(key: string, value: unknown, ttlMs = 3_600_000): void {
    this.store.set(key, { key, value, timestamp: Date.now(), ttl: ttlMs });
  }

  get<T = unknown>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  /** Remember a fact about the current conversation. */
  rememberFact(fact: string, context: string): void {
    const facts = this.get<Array<{ fact: string; context: string; timestamp: number }>>("conversation_facts") ?? [];
    facts.push({ fact, context, timestamp: Date.now() });
    this.set("conversation_facts", facts);
  }

  /** Return a bullet-point summary of the last 10 facts. */
  getConversationSummary(): string {
    const facts = this.get<Array<{ fact: string }>>("conversation_facts") ?? [];
    return facts.slice(-10).map((f) => `- ${f.fact}`).join("\n");
  }
}

export const agentMemory = new AgentMemory();
