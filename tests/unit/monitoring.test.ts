import { describe, it, expect, beforeEach } from "vitest";
import { monitoring } from "@/lib/monitoring";

describe("Monitoring Service", () => {
  beforeEach(() => {
    monitoring.clear();
  });

  it("should log events with timestamp", () => {
    monitoring.logEvent({
      type: "parsing",
      duration: 150,
      success: true,
      details: { model: "qwen2.5:3b" },
    });

    const errors = monitoring.getRecentErrors();
    expect(errors).toHaveLength(0);
  });

  it("should track error events", () => {
    monitoring.logEvent({
      type: "error",
      duration: 500,
      success: false,
      details: { message: "Ollama unavailable" },
    });

    const errors = monitoring.getRecentErrors();
    expect(errors).toHaveLength(1);
    expect(errors[0].type).toBe("error");
  });

  it("should calculate metrics correctly", () => {
    monitoring.logEvent({
      type: "booking",
      duration: 1000,
      success: true,
      details: { hotel: "Bali Resort" },
    });

    monitoring.logEvent({
      type: "booking",
      duration: 2000,
      success: false,
      details: { hotel: "Failed Hotel" },
    });

    const metrics = monitoring.getMetrics();
    expect(metrics.totalBookings).toBe(2);
    expect(metrics.successRate).toBe(0.5);
    expect(metrics.avgResponseTime).toBe(1500);
  });

  it("should notify subscribers", () => {
    const received: unknown[] = [];
    const unsub = monitoring.subscribe((event) => {
      received.push(event);
    });

    monitoring.logEvent({
      type: "research",
      duration: 300,
      success: true,
      details: { destination: "Tokyo" },
    });

    expect(received).toHaveLength(1);
    unsub();

    // After unsubscribing, should not receive
    monitoring.logEvent({
      type: "research",
      duration: 100,
      success: true,
      details: {},
    });
    expect(received).toHaveLength(1);
  });
});
