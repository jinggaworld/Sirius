import { OLLAMA_CONFIG } from "./config";

export interface OllamaHealthStatus {
  available: boolean;
  modelLoaded: boolean;
  responseTime: number;
  error?: string;
}

/**
 * Check whether the Ollama server is reachable and the configured
 * model is loaded.
 */
export async function checkOllamaHealth(): Promise<OllamaHealthStatus> {
  const startTime = Date.now();

  try {
    const response = await fetch(`${OLLAMA_CONFIG.host}/api/tags`);
    if (!response.ok) {
      return {
        available: false,
        modelLoaded: false,
        responseTime: Date.now() - startTime,
        error: `HTTP ${response.status}`,
      };
    }

    const data: { models?: Array<{ name: string }> } = await response.json();
    const models = data.models?.map((m) => m.name) ?? [];
    const modelLoaded = models.some((name) =>
      name.startsWith(OLLAMA_CONFIG.model)
    );

    return {
      available: true,
      modelLoaded,
      responseTime: Date.now() - startTime,
    };
  } catch (err: unknown) {
    return {
      available: false,
      modelLoaded: false,
      responseTime: Date.now() - startTime,
      error: err instanceof Error ? err.message : "Connection failed",
    };
  }
}
