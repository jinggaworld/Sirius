import { describe, it, expect } from "vitest";
import { encodeBookingCalldata, isBookWithDelegation } from "@/lib/abi/booking-encoder";

describe("Booking Encoder", () => {
  it("should produce correctly formatted calldata", () => {
    const calldata = encodeBookingCalldata(
      "0x1234567890abcdef1234567890abcdef12345678",
      "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      1_700_000_000,
      1_700_000_000 + 3 * 86400,
    );

    // Should start with the function selector
    expect(calldata.startsWith("0x9b3b76cc")).toBe(true);

    // Should be hex and 4 + 32*4 = 132 bytes = 264 hex chars + 0x prefix = 266
    expect(calldata.length).toBe(266);

    // Should be valid hex
    expect(/^0x[a-f0-9]+$/.test(calldata)).toBe(true);
  });

  it("should pad addresses to 32 bytes", () => {
    const calldata = encodeBookingCalldata(
      "0x0000000000000000000000000000000000000001",
      "0x0000000000000000000000000000000000000002",
      100,
      200,
    );

    // After selector (10 chars), first param should be 64 hex chars (32 bytes)
    const userParam = calldata.slice(10, 74);
    expect(userParam.length).toBe(64);
    expect(userParam.endsWith("01")).toBe(true);

    const hotelParam = calldata.slice(74, 138);
    expect(hotelParam.length).toBe(64);
    expect(hotelParam.endsWith("02")).toBe(true);
  });

  it("should encode check-in and check-out timestamps", () => {
    const checkIn = 1_700_000_000;
    const checkOut = 1_700_086_400;

    const calldata = encodeBookingCalldata(
      "0x0000000000000000000000000000000000000001",
      "0x0000000000000000000000000000000000000002",
      checkIn,
      checkOut,
    );

    // Last 128 hex chars are checkIn (64) + checkOut (64)
    const checkInHex = calldata.slice(138, 202);
    const checkOutHex = calldata.slice(202, 266);

    expect(BigInt(`0x${checkInHex}`)).toBe(BigInt(checkIn));
    expect(BigInt(`0x${checkOutHex}`)).toBe(BigInt(checkOut));
  });

  it("should detect bookWithDelegation selector", () => {
    const calldata = encodeBookingCalldata(
      "0x0000000000000000000000000000000000000001",
      "0x0000000000000000000000000000000000000002",
      100,
      200,
    );

    expect(isBookWithDelegation(calldata)).toBe(true);
  });
});
