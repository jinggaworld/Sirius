// Core domain types for Sirius AI Travel Agent

export interface TravelRequest {
  destination: string;
  checkIn: string; // ISO date
  checkOut: string;
  maxBudget: number;
  currency: string;
  preferences: string[];
}

export interface BookingOption {
  id: string;
  name: string;
  price: number;
  currency: string;
  rating: number;
  description: string;
  amenities: string[];
  imageUrl: string;
}

export interface DelegationConfig {
  spendingLimit: bigint;
  expiryTimestamp: bigint;
  allowedDestinations: `0x${string}`[];
  maxTransactionsPerDay: number;
}

export interface AgentAction {
  type: "research" | "payment" | "booking" | "verification" | "notification";
  status: "pending" | "completed" | "failed";
  description: string;
  timestamp: number;
  result?: unknown;
  error?: string;
}

export interface BookingRecord {
  id: string;
  hotel: string;
  destination: string;
  checkIn: string;
  checkOut: string;
  amount: number;
  currency: string;
  transactionHash: string;
  status: "pending" | "confirmed" | "cancelled";
  timestamp: number;
}

export interface PermissionState {
  context: string;
  delegationManager: `0x${string}`;
  grantedAt: number;
  expiresAt: number;
  spendingLimit: string;
  remainingBudget: string;
}
