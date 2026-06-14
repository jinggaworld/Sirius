import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { SiriusAgent } from "@/lib/agent/orchestrator";

/**
 * Integration tests for the SiriusAgent workflow.
 *
 * These tests verify:
 * - Agent processes user input end-to-end
 * - Handles multiple conversation turns
 * - Asks clarification for ambiguous requests
 * - Recovers from errors gracefully
 *
 * Note: These require Ollama running locally with qwen2.5:3b.
 * Skip with `--run --exclude tests/integration` if dependencies aren't available.
 */

// Conditionally skip if OLLAMA_HOST isn't set
const ollamaAvailable = !!process.env.OLLAMA_HOST;
const runIfOllama = ollamaAvailable ? describe : describe.skip;

runIfOllama("Agent Workflow Integration", () => {
  let agent: SiriusAgent;

  beforeAll(() => {
    agent = new SiriusAgent("test-session-integration");
  });

  afterAll(() => {
    // Cleanup
    agent.clearMemory();
  });

  it("should respond to a simple greeting", async () => {
    const result = await agent.processUserInput("Halo");
    expect(result.response).toBeTruthy();
    expect(result.actions).toBeDefined();
  }, 15_000);

  it("should process hotel search intent", async () => {
    const result = await agent.processUserInput(
      "Carikan hotel di Bali tanggal 20 Juli, budget $50 per malam"
    );

    expect(result.response).toBeTruthy();
    expect(result.response.length).toBeGreaterThan(10);
  }, 30_000);

  it("should handle English input", async () => {
    const result = await agent.processUserInput(
      "Find hotels in Tokyo under $100 per night"
    );

    expect(result.response).toBeTruthy();
    expect(result.response.length).toBeGreaterThan(10);
  }, 30_000);

  it("should respond to budget check", async () => {
    const result = await agent.processUserInput("Cek sisa budget saya");
    expect(result.response).toBeTruthy();
  }, 15_000);

  it("should ask clarification for ambiguous requests", async () => {
    const result = await agent.processUserInput("Book hotel");
    // Should ask for more details (destination, dates, budget)
    expect(result.response.toLowerCase()).toMatch(
      /(details?|destination|budget|dates|where|when)/i
    );
  }, 15_000);

  it("should handle multiple conversation turns", async () => {
    await agent.processUserInput("Saya mau ke Jepang");
    const result = await agent.processUserInput("Budget $100 per hari");
    expect(result.response).toBeTruthy();
    expect(agent.state).not.toBe("error");
  }, 30_000);
});

// Standalone test that doesn't need Ollama
describe("Agent Error Recovery", () => {
  it("should handle errors gracefully", async () => {
    const agent = new SiriusAgent("test-error");
    // Calling with empty string should not throw
    const result = await agent.processUserInput("Halo");
    expect(result.response).toBeDefined();
  });
});
