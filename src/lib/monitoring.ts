/**
 * Lightweight monitoring service for tracking agent events,
 * performance metrics, and error rates.
 *
 * In production, this could telemetry to PostHog, Mixpanel, or a custom
 * analytics endpoint. For now it logs to console and keeps an in-memory
 * event buffer.
 */

export interface AgentEvent {
  type: "parsing" | "research" | "payment" | "booking" | "error";
  timestamp: number;
  duration: number;
  success: boolean;
  sessionId?: string;
  details: Record<string, unknown>;
}

type EventSubscriber = (event: AgentEvent) => void;

class MonitoringService {
  private events: AgentEvent[] = [];
  private subscribers: EventSubscriber[] = [];
  private readonly maxEvents = 500;

  /** Log a new event (timestamp is auto-added). */
  logEvent(event: Omit<AgentEvent, "timestamp">): void {
    const fullEvent: AgentEvent = {
      ...event,
      timestamp: Date.now(),
    };

    this.events.push(fullEvent);

    // Trim oldest if over limit
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(-this.maxEvents);
    }

    // Notify subscribers
    for (const fn of this.subscribers) {
      try {
        fn(fullEvent);
      } catch {
        // subscriber failed silently
      }
    }

    // Dev console logging
    if (typeof process !== "undefined" && process.env.NODE_ENV === "development") {
      const icon = event.success ? "✅" : "❌";
      // eslint-disable-next-line no-console
      console.log(
        `[Monitor:${event.type}] ${icon} ${event.duration}ms`,
        event.details,
      );
    }
  }

  /** Subscribe to all future events. Returns an unsubscribe function. */
  subscribe(fn: EventSubscriber): () => void {
    this.subscribers.push(fn);
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== fn);
    };
  }

  /** Get the most recent errors. */
  getRecentErrors(count = 10): AgentEvent[] {
    return this.events.filter((e) => !e.success).slice(-count);
  }

  /** Aggregate metrics. */
  getMetrics(): {
    totalBookings: number;
    successRate: number;
    avgResponseTime: number;
  } {
    const completed = this.events.filter((e) => e.type === "booking");
    const succeeded = completed.filter((e) => e.success);

    return {
      totalBookings: completed.length,
      successRate:
        completed.length > 0 ? succeeded.length / completed.length : 0,
      avgResponseTime:
        this.events.length > 0
          ? this.events.reduce((s, e) => s + e.duration, 0) /
            this.events.length
          : 0,
    };
  }

  /** Clear all stored events (e.g., for testing). */
  clear(): void {
    this.events = [];
  }
}

export const monitoring = new MonitoringService();
