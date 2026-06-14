import { describe, it, expect } from "vitest";
import {
  createBasePermissionRequest,
  DEFAULT_SPENDING_LIMIT,
  USDC_BASE,
} from "@/lib/delegation/permissions";

describe("Permission Requests", () => {
  it("should create a valid permission request with default values", () => {
    const request = createBasePermissionRequest(
      "0xuser000000000000000000000000000000000001",
      "0xagent000000000000000000000000000000000002",
    );

    expect(request.from).toBe("0xuser000000000000000000000000000000000001");
    expect(request.to).toBe("0xagent000000000000000000000000000000000002");
    expect(request.permissions).toHaveLength(1);
    expect(request.permissions[0].type).toBe("erc20-allowance");
    expect(request.permissions[0].data.amount).toBe(DEFAULT_SPENDING_LIMIT);
    expect(request.permissions[0].data.token).toBe(USDC_BASE);
    expect(request.rules).toHaveLength(1);
    expect(request.rules[0].type).toBe("expiry");
    expect(request.isAdjustmentAllowed).toBe(true);
  });

  it("should set custom spending limit", () => {
    const request = createBasePermissionRequest(
      "0xuser000000000000000000000000000000000001",
      "0xagent000000000000000000000000000000000002",
      "50000000", // 50 USDC
    );

    expect(request.permissions[0].data.amount).toBe("50000000");
  });

  it("should set expiry in the future", () => {
    const now = Math.floor(Date.now() / 1000);
    const request = createBasePermissionRequest(
      "0xuser000000000000000000000000000000000001",
      "0xagent000000000000000000000000000000000002",
      "50000000",
      7, // 7 days
    );

    const expiry = request.rules[0].data.expiry as number;
    expect(expiry).toBeGreaterThan(now);
    expect(expiry).toBeLessThanOrEqual(now + 7 * 24 * 60 * 60 + 5); // allow 5s tolerance
  });

  it("should use custom expiry days", () => {
    const request = createBasePermissionRequest(
      "0xuser000000000000000000000000000000000001",
      "0xagent000000000000000000000000000000000002",
      "1000000",
      1, // 1 day
    );

    const now = Math.floor(Date.now() / 1000);
    const expiry = request.rules[0].data.expiry as number;
    expect(expiry).toBeGreaterThan(now);
    expect(expiry - now).toBeLessThanOrEqual(86400 + 5);
  });
});
