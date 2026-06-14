export interface AgentAction {
  type: "research" | "payment" | "booking" | "verification" | "notification";
  status: "pending" | "completed" | "failed";
  description: string;
  timestamp: number;
  result?: unknown;
  error?: string;
}

export class ActionTracker {
  private actions: AgentAction[] = [];

  startAction(
    type: AgentAction["type"],
    description: string
  ): string {
    const action: AgentAction = {
      type,
      status: "pending",
      description,
      timestamp: Date.now(),
    };
    this.actions.push(action);
    return description;
  }

  completeAction(description: string, result?: unknown): void {
    const action = this.actions.find(
      (a) => a.description === description
    );
    if (action) {
      action.status = "completed";
      action.result = result;
    }
  }

  failAction(description: string, error: string): void {
    const action = this.actions.find(
      (a) => a.description === description
    );
    if (action) {
      action.status = "failed";
      action.error = error;
    }
  }

  getRecentActions(count = 5): AgentAction[] {
    return this.actions.slice(-count);
  }

  get pendingActions(): AgentAction[] {
    return this.actions.filter((a) => a.status === "pending");
  }

  get all(): AgentAction[] {
    return [...this.actions];
  }
}
