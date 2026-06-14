import { describe, it, expect, beforeEach } from "vitest";
import { AgentPerformanceMonitor } from "@/lib/agent/performance";

describe("Agent Performance Monitor", () => {
  let perf: AgentPerformanceMonitor;

  beforeEach(() => {
    perf = new AgentPerformanceMonitor();
  });

  it("should record and report timing", () => {
    perf.record("test-op", 150);
    perf.record("test-op", 250);

    expect(perf.getAverageTime("test-op")).toBe(200);
    expect(perf.getMinTime("test-op")).toBe(150);
    expect(perf.getMaxTime("test-op")).toBe(250);
    expect(perf.getSampleCount("test-op")).toBe(2);
  });

  it("should return 0 for unknown labels", () => {
    expect(perf.getAverageTime("unknown")).toBe(0);
    expect(perf.getMinTime("unknown")).toBe(0);
    expect(perf.getMaxTime("unknown")).toBe(0);
    expect(perf.getSampleCount("unknown")).toBe(0);
  });

  it("should keep only the last 100 samples", () => {
    for (let i = 0; i < 150; i++) {
      perf.record("busy-op", 100);
    }
    expect(perf.getSampleCount("busy-op")).toBe(100);
  });

  it("should generate a report", () => {
    perf.record("parse", 200);
    perf.record("research", 3000);

    const report = perf.getReport();
    expect(report.parse).toBeDefined();
    expect(report.research).toBeDefined();
    expect(Object.keys(report)).toHaveLength(2);
  });

  it("should clear all metrics", () => {
    perf.record("op", 100);
    perf.clear();
    expect(perf.getSampleCount("op")).toBe(0);
  });
});
