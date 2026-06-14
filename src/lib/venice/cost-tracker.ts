/**
 * Per-model cost per 1M tokens (input / output) in USD.
 * Prices are approximate and should be kept in sync with
 * https://docs.venice.ai/overview/pricing
 */
const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "kimi-k2-6": { input: 0.002, output: 0.008 },
  "openai-gpt-55": { input: 0.0015, output: 0.006 },
  "qwen-25-72b": { input: 0.0005, output: 0.0015 },
  "llama-4-70b": { input: 0.0003, output: 0.001 },
};

const DEFAULT_COST = MODEL_COSTS["kimi-k2-6"];

/**
 * Estimate the USD cost of a Venice API call.
 *
 * @param model        – Model ID (e.g. "kimi-k2-6")
 * @param inputTokens  – Number of prompt tokens
 * @param outputTokens – Number of completion tokens
 */
export function estimateTokenCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const costs = MODEL_COSTS[model] ?? DEFAULT_COST;
  const total =
    (inputTokens / 1_000_000) * costs.input +
    (outputTokens / 1_000_000) * costs.output;
  return Number(total.toFixed(6));
}

/**
 * Return a user-facing cost summary string.
 */
export function formatCostEstimate(
  model: string,
  inputTokens: number,
  outputTokens: number
): string {
  const cost = estimateTokenCost(model, inputTokens, outputTokens);
  return `$${cost.toFixed(6)} (${model}: ${inputTokens} in / ${outputTokens} out)`;
}
