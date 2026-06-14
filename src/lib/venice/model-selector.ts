export interface TaskProfile {
  type: "research" | "parsing" | "verification" | "chat" | "planning";
  complexity: "low" | "medium" | "high";
}

/**
 * Select the most cost-effective Venice AI model for a given task.
 */
export function selectModel(task: TaskProfile): string {
  switch (task.type) {
    case "research":
    case "planning":
      return task.complexity === "high" ? "kimi-k2-6" : "openai-gpt-55";

    case "parsing":
      return "qwen-25-72b"; // good at structured output, cheaper

    case "verification":
      return "llama-4-70b"; // capable enough, lowest cost

    case "chat":
      return "openai-gpt-55"; // balanced quality / price

    default:
      return "kimi-k2-6";
  }
}
