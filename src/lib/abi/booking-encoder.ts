/**
 * Shared ABI encoder for `bookWithDelegation(address,address,uint256,uint256)`.
 *
 * Function selector: keccak256("bookWithDelegation(address,address,uint256,uint256)")
 * First 4 bytes: 0x9b3b76cc
 *
 * This is used by both the booking API route and the agent handler
 * so encoding logic stays in one place.
 */

const SELECTOR = "0x9b3b76cc";

/**
 * Pad an Ethereum address to 32 bytes (left-padded with zeros).
 */
function padAddress(addr: string): string {
  return "000000000000000000000000" + addr.replace("0x", "").toLowerCase();
}

/**
 * Pad a uint256 value to 32 bytes (hex, left-padded).
 */
function padUint(val: number | bigint): string {
  const hex =
    typeof val === "bigint" ? val.toString(16) : Math.floor(val).toString(16);
  return hex.padStart(64, "0");
}

/**
 * ABI-encode a call to bookWithDelegation(address,address,uint256,uint256).
 */
export function encodeBookingCalldata(
  user: string,
  hotel: string,
  checkIn: number | bigint,
  checkOut: number | bigint,
): `0x${string}` {
  const calldata =
    SELECTOR +
    padAddress(user) +
    padAddress(hotel) +
    padUint(checkIn) +
    padUint(checkOut);

  return calldata as `0x${string}`;
}

/**
 * Decode the function selector from calldata to verify it matches.
 */
export function decodeSelector(calldata: `0x${string}`): string {
  return calldata.slice(0, 10) as `0x${string}`;
}

/**
 * Check if calldata targets the bookWithDelegation function.
 */
export function isBookWithDelegation(calldata: `0x${string}`): boolean {
  return decodeSelector(calldata).toLowerCase() === SELECTOR;
}
