import type {
  BudgetOutput,
  ChecklistOutput,
  DevilsAdvocateOutput,
  EventInput,
  ScheduleOutput,
  TaskType,
} from "./schemas";

export type AgentId = "mastermind" | "workhorse" | "devils_advocate";

export interface ActivityLogEntry {
  timestamp: string;
  agent?: AgentId;
  type: OrchestratorEvent["type"];
  message: string;
}

export interface FinalPlan {
  event: EventInput;
  summary: string;
  schedule: ScheduleOutput;
  budget: BudgetOutput;
  checklist: ChecklistOutput;
  review: DevilsAdvocateOutput;
  approvedWithWarnings: boolean;
  rounds: number;
  log: ActivityLogEntry[];
}

export type OrchestratorEvent =
  | {
      type: "run_started";
      timestamp: string;
      event: EventInput;
    }
  | {
      type: "agent_started";
      timestamp: string;
      agent: AgentId;
      taskId?: string;
      taskType?: TaskType;
      round?: number;
      message: string;
    }
  | {
      type: "agent_completed";
      timestamp: string;
      agent: AgentId;
      taskId?: string;
      taskType?: TaskType;
      round?: number;
      message: string;
    }
  | {
      type: "agent_retry";
      timestamp: string;
      agent: AgentId;
      attempt: number;
      maxAttempts: number;
      delayMs: number;
      reason: "rate_limit" | "server_error" | "invalid_json";
      message: string;
    }
  | {
      type: "handoff";
      timestamp: string;
      from: AgentId;
      to: AgentId;
      message?: string;
    }
  | {
      type: "review_rejected";
      timestamp: string;
      round: number;
      review: DevilsAdvocateOutput;
    }
  | {
      type: "revision_started";
      timestamp: string;
      round: number;
      taskIds: string[];
      message: string;
    }
  | {
      type: "review_approved";
      timestamp: string;
      round: number;
      approvedWithWarnings: boolean;
      review: DevilsAdvocateOutput;
    }
  | {
      type: "run_completed";
      timestamp: string;
      plan: FinalPlan;
    }
  | {
      type: "error";
      timestamp: string;
      agent?: AgentId;
      message: string;
    };
