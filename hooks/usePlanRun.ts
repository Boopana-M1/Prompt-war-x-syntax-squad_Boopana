"use client";

import { useCallback, useReducer, useRef } from "react";
import type { AgentId, FinalPlan, OrchestratorEvent } from "@/lib/events";
import type { DevilsAdvocateOutput, EventInput } from "@/lib/schemas";

export type AgentStatus =
  | "waiting"
  | "active"
  | "completed"
  | "rejected-warning"
  | "error";

export type RunStatus = "idle" | "running" | "completed" | "error";

export interface AgentCardState {
  status: AgentStatus;
  currentMessage: string;
}

export interface ActivityFeedItem {
  id: string;
  timestamp: string;
  agent?: AgentId;
  type: OrchestratorEvent["type"];
  message: string;
}

export interface ReviewRoundItem {
  round: number;
  verdict: DevilsAdvocateOutput["verdict"];
  riskScore: number;
  summary: string;
  issues: DevilsAdvocateOutput["issues"];
  approvedWithWarnings: boolean;
}

export interface ActiveHandoff {
  id: number;
  from: AgentId;
  to: AgentId;
  message?: string;
}

export interface PlanRunState {
  runStatus: RunStatus;
  agents: Record<AgentId, AgentCardState>;
  activityLog: ActivityFeedItem[];
  reviewRounds: ReviewRoundItem[];
  activeHandoff: ActiveHandoff | null;
  handoffSeq: number;
  finalPlan: FinalPlan | null;
  error: { agent?: AgentId; message: string } | null;
  lastInput: EventInput | null;
}

const DEFAULT_MESSAGES: Record<AgentId, string> = {
  mastermind: "Ready to break down your event into tasks.",
  workhorse: "Waiting for assigned tasks.",
  devils_advocate: "Waiting to audit the completed draft.",
};

export function createInitialAgents(): Record<AgentId, AgentCardState> {
  return {
    mastermind: { status: "waiting", currentMessage: DEFAULT_MESSAGES.mastermind },
    workhorse: { status: "waiting", currentMessage: DEFAULT_MESSAGES.workhorse },
    devils_advocate: {
      status: "waiting",
      currentMessage: DEFAULT_MESSAGES.devils_advocate,
    },
  };
}

export const INITIAL_PLAN_RUN_STATE: PlanRunState = {
  runStatus: "idle",
  agents: createInitialAgents(),
  activityLog: [],
  reviewRounds: [],
  activeHandoff: null,
  handoffSeq: 0,
  finalPlan: null,
  error: null,
  lastInput: null,
};

export type PlanRunAction =
  | { type: "start_request"; input: EventInput }
  | { type: "orchestrator_event"; event: OrchestratorEvent }
  | { type: "request_failed"; message: string; agent?: AgentId }
  | { type: "reset" };

function describeLogMessage(event: OrchestratorEvent): {
  agent?: AgentId;
  message: string;
} {
  switch (event.type) {
    case "run_started":
      return {
        message: `Started planning ${event.event.eventType} for ${event.event.guests} guests (INR ${event.event.budget.toLocaleString("en-IN")}) on ${event.event.date}.`,
      };
    case "agent_started":
    case "agent_completed":
    case "agent_retry":
      return { agent: event.agent, message: event.message };
    case "handoff":
      return {
        agent: event.from,
        message: event.message ?? `Handed off from ${event.from} to ${event.to}.`,
      };
    case "review_rejected":
      return {
        agent: "devils_advocate",
        message: `Rejected round ${event.round}: ${event.review.issues.length} issue(s) flagged (risk ${event.review.riskScore}/100).`,
      };
    case "revision_started":
      return { agent: "workhorse", message: event.message };
    case "review_approved":
      return {
        agent: "devils_advocate",
        message: event.approvedWithWarnings
          ? `Finalized with warnings on round ${event.round} (risk ${event.review.riskScore}/100).`
          : `Approved on round ${event.round} (risk ${event.review.riskScore}/100).`,
      };
    case "run_completed":
      return { message: "All agents finished. Final plan is ready." };
    case "error":
      return { agent: event.agent, message: event.message };
  }
}

export function planRunReducer(
  state: PlanRunState,
  action: PlanRunAction
): PlanRunState {
  if (action.type === "reset") {
    return INITIAL_PLAN_RUN_STATE;
  }

  if (action.type === "start_request") {
    return {
      ...INITIAL_PLAN_RUN_STATE,
      runStatus: "running",
      lastInput: action.input,
    };
  }

  if (action.type === "request_failed") {
    const agents = { ...state.agents };
    if (action.agent) {
      agents[action.agent] = {
        status: "error",
        currentMessage: action.message,
      };
    }
    return {
      ...state,
      runStatus: "error",
      agents,
      activeHandoff: null,
      error: { agent: action.agent, message: action.message },
      activityLog: [
        {
          id: `err-${state.activityLog.length}-${Date.now()}`,
          timestamp: new Date().toISOString(),
          agent: action.agent,
          type: "error",
          message: action.message,
        },
        ...state.activityLog,
      ],
    };
  }

  const event = action.event;
  const logEntryDetails = describeLogMessage(event);
  const nextLogItem: ActivityFeedItem = {
    id: `${event.type}-${state.activityLog.length}-${event.timestamp}`,
    timestamp: event.timestamp,
    agent: logEntryDetails.agent,
    type: event.type,
    message: logEntryDetails.message,
  };
  const activityLog = [nextLogItem, ...state.activityLog];

  switch (event.type) {
    case "run_started":
      return {
        ...state,
        runStatus: "running",
        agents: createInitialAgents(),
        activityLog,
        reviewRounds: [],
        activeHandoff: null,
        finalPlan: null,
        error: null,
        lastInput: event.event,
      };

    case "agent_started":
      return {
        ...state,
        activityLog,
        agents: {
          ...state.agents,
          [event.agent]: {
            status: "active",
            currentMessage: event.message,
          },
        },
      };

    case "agent_retry":
      return {
        ...state,
        activityLog,
        agents: {
          ...state.agents,
          [event.agent]: {
            status: "active",
            currentMessage: event.message,
          },
        },
      };

    case "agent_completed":
      return {
        ...state,
        activityLog,
        agents: {
          ...state.agents,
          [event.agent]: {
            status: "completed",
            currentMessage: event.message,
          },
        },
      };

    case "handoff": {
      const nextSeq = state.handoffSeq + 1;
      return {
        ...state,
        activityLog,
        handoffSeq: nextSeq,
        activeHandoff: {
          id: nextSeq,
          from: event.from,
          to: event.to,
          message: event.message,
        },
      };
    }

    case "review_rejected":
      return {
        ...state,
        activityLog,
        agents: {
          ...state.agents,
          devils_advocate: {
            status: "rejected-warning",
            currentMessage: event.review.summary,
          },
        },
        reviewRounds: [
          ...state.reviewRounds,
          {
            round: event.round,
            verdict: event.review.verdict,
            riskScore: event.review.riskScore,
            summary: event.review.summary,
            issues: event.review.issues,
            approvedWithWarnings: false,
          },
        ],
      };

    case "revision_started":
      return {
        ...state,
        activityLog,
        agents: {
          ...state.agents,
          workhorse: {
            status: "active",
            currentMessage: event.message,
          },
        },
      };

    case "review_approved": {
      const existingRoundIdx = state.reviewRounds.findIndex(
        (r) => r.round === event.round
      );
      const updatedRounds =
        existingRoundIdx >= 0
          ? state.reviewRounds.map((r, idx) =>
              idx === existingRoundIdx
                ? { ...r, approvedWithWarnings: event.approvedWithWarnings }
                : r
            )
          : [
              ...state.reviewRounds,
              {
                round: event.round,
                verdict: event.review.verdict,
                riskScore: event.review.riskScore,
                summary: event.review.summary,
                issues: event.review.issues,
                approvedWithWarnings: event.approvedWithWarnings,
              },
            ];

      return {
        ...state,
        activityLog,
        reviewRounds: updatedRounds,
        agents: {
          ...state.agents,
          devils_advocate: {
            status: event.approvedWithWarnings
              ? "rejected-warning"
              : "completed",
            currentMessage: event.approvedWithWarnings
              ? "Finalized with remaining advisories after max revisions."
              : event.review.summary,
          },
        },
      };
    }

    case "run_completed":
      return {
        ...state,
        runStatus: "completed",
        activityLog,
        activeHandoff: null,
        finalPlan: event.plan,
        agents: {
          mastermind: {
            status: "completed",
            currentMessage: state.agents.mastermind.currentMessage,
          },
          workhorse: {
            status: "completed",
            currentMessage: state.agents.workhorse.currentMessage,
          },
          devils_advocate: {
            status: event.plan.approvedWithWarnings
              ? "rejected-warning"
              : "completed",
            currentMessage: event.plan.approvedWithWarnings
              ? "Finalized with remaining advisories."
              : "Plan approved and ready.",
          },
        },
      };

    case "error": {
      const agents = { ...state.agents };
      if (event.agent) {
        agents[event.agent] = {
          status: "error",
          currentMessage: event.message,
        };
      }
      return {
        ...state,
        runStatus: "error",
        activityLog,
        activeHandoff: null,
        agents,
        error: { agent: event.agent, message: event.message },
      };
    }
  }
}

export function usePlanRun() {
  const [state, dispatch] = useReducer(planRunReducer, INITIAL_PLAN_RUN_STATE);
  const abortRef = useRef<AbortController | null>(null);

  const cancelRun = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    cancelRun();
    dispatch({ type: "reset" });
  }, [cancelRun]);

  const startPlan = useCallback(
    async (input: EventInput) => {
      cancelRun();
      const controller = new AbortController();
      abortRef.current = controller;

      dispatch({ type: "start_request", input });

      try {
        const response = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal: controller.signal,
        });

        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          dispatch({
            type: "request_failed",
            message:
              body.error ||
              `Server returned ${response.status}. Please check your inputs and try again.`,
          });
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          dispatch({
            type: "request_failed",
            message: "Streaming is not supported in this browser.",
          });
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let sawTerminalEvent = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() ?? "";

          for (const chunk of chunks) {
            const line = chunk
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;

            const event = JSON.parse(line.slice(6)) as OrchestratorEvent;
            if (event.type === "run_completed" || event.type === "error") {
              sawTerminalEvent = true;
            }
            dispatch({ type: "orchestrator_event", event });
          }
        }

        if (!sawTerminalEvent && !controller.signal.aborted) {
          dispatch({
            type: "request_failed",
            message:
              "Connection ended before the plan finished. Please try again.",
          });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        dispatch({
          type: "request_failed",
          message:
            err instanceof Error
              ? err.message
              : "Network error while contacting the planning service.",
        });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [cancelRun]
  );

  return {
    state,
    startPlan,
    cancelRun,
    reset,
  };
}
