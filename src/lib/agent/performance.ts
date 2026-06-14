/**
 * Performance monitor for agent operations.
 *
 * Tracks execution time of labelled operations and keeps
 * the last 100 samples per label for statistical reporting.
 */

interface MetricSample {
  label: string;
  duration: number;
  timestamp: number;
}

export class AgentPerformanceMonitor {
  private metrics = new Map<string, number[]>();

  /** Start a timer and return a stop function. */
  startTimer(label: string): () => number {
    const start = performance.now();
    return () => {
      const duration = performance.now() - start;
      this.record(label, duration);
      return duration;
    };
  }

  /** Record a duration manually (ms). */
  record(label: string, duration: number): void {
    const existing = this.metrics.get(label) ?? [];
    existing.push(duration);
    // Keep the last 100 samples per label
    this.metrics.set(label, existing.slice(-100));
  }

  /** Average time for a label (ms). Returns 0 if no data. */
  getAverageTime(label: string): number {
    const times = this.metrics.get(label);
    if (!times || times.length === 0) return 0;
    return times.reduce((a, b) => a + b, 0) / times.length;
  }

  /** Min time for a label. */
  getMinTime(label: string): number {
    const times = this.metrics.get(label);
    if (!times || times.length === 0) return 0;
    return Math.min(...times);
  }

  /** Max time for a label. */
  getMaxTime(label: string): number {
    const times = this.metrics.get(label);
    if (!times || times.length === 0) return 0;
    return Math.max(...times);
  }

  /** Total recorded samples. */
  getSampleCount(label: string): number {
    return this.metrics.get(label)?.length ?? 0;
  }

  /** Get a full report of all tracked labels. */
  getReport(): Record<string, { avg: number; min: number; max: number; count: number }> {
    const report: Record<string, { avg: number; min: number; max: number; count: number }> = {};
    for (const [label] of this.metrics) {
      report[label] = {
        avg: this.getAverageTime(label),
        min: this.getMinTime(label),
        max: this.getMaxTime(label),
        count: this.getSampleCount(label),
      };
    }
    return report;
  }

  /** Get all raw samples (for debugging / export). */
  getAllSamples(): MetricSample[] {
    const samples: MetricSample[] = [];
    for (const [label, times] of this.metrics) {
      for (const duration of times) {
        samples.push({ label, duration, timestamp: Date.now() });
      }
    }
    return samples;
  }

  /** Clear all stored metrics. */
  clear(): void {
    this.metrics.clear();
  }
}

export const perfMonitor = new AgentPerformanceMonitor();
