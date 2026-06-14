import { describe, it, expect } from "vitest";
import { estimateTokenCost, formatCostEstimate } from "@/lib/venice/cost-tracker";

describe("Venice Cost Tracker", () => {
  describe("estimateTokenCost", () => {
    it("should estimate cost for default model", () => {
      const cost = estimateTokenCost("kimi-k2-6", 500, 1500);
      expect(cost).toBeGreaterThan(0);
    });

    it("should estimate cost for different models", () => {
      const cost = estimateTokenCost("gpt-4o-placeholder", 1000, 2000);
      expect(cost).toBeGreaterThan(0);
    });

    it("should estimate cost for qwen model", () => {
      const cost = estimateTokenCost("qwen-25-72b", 1000, 1000);
      expect(cost).toBeGreaterThan(0);
    });

    it("should handle zero tokens", () => {
      const cost = estimateTokenCost("kimi-k2-6", 0, 0);
      expect(cost).toBe(0);
    });

    it("should fall back to default cost for unknown models", () => {
      const cost = estimateTokenCost("unknown-model", 1_000_000, 1_000_000);
      // Should use kimi-k2-6 pricing: 0.002 + 0.008 = 0.01
      expect(cost).toBeCloseTo(0.01, 4);
    });
  });

  describe("formatCostEstimate", () => {
    it("should format cost estimate as string", () => {
      const formatted = formatCostEstimate("kimi-k2-6", 500, 1500);
      expect(formatted).toContain("kimi-k2-6");
      expect(formatted).toContain("$");
    });
  });
});
