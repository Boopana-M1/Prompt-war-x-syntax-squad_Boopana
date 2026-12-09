import assert from "node:assert/strict";
import test from "node:test";
import {
  INITIAL_PLAN_RUN_STATE,
  planRunReducer,
} from "../hooks/usePlanRun";
import type { FinalPlan } from "../lib/events";
import type { EventInput } from "../lib/schemas";

const SAMPLE_INPUT: EventInput = {
  eventType: "Workshop",
  date: "2026-12-20",
  budget: 30000,
  guests: 60,
};

const SAMPLE_FINAL_PLAN: FinalPlan = {
  event: SAMPLE_INPUT,
  summary: "Hands-on AI workshop for 60 guests.",
  schedule: {
    items: [{ startTime: "09:00", endTime: "10:00", activity: "Check-in & AV check" }],
  },
  budget: {
    currency: "INR",
    total: 30000,
    categories: [{ name: "Catering", amount: 30000, percent: 100 }],
  },
  checklist: {
    groups: [
      {
        name: "Logistics",
        items: [{ text: "Test projector", priority: "high" }],
      },
    ],
  },
  review: {
    verdict: "approve",
    riskScore: 10,
    summary: "Looks solid.",
    issues: [],
  },
  approvedWithWarnings: false,
  rounds: 1,
  log: [],
};

test("planRunReducer tracks live SSE events without timers or fake state", () => {
  let state = planRunReducer(INITIAL_PLAN_RUN_STATE, {
    type: "start_request",
    input: SAMPLE_INPUT,
  });
  assert.equal(state.runStatus, "running");
  assert.equal(state.agents.mastermind.status, "waiting");

  state = planRunReducer(state, {
    type: "orchestrator_event",
    event: {
      type: "agent_started",
      timestamp: "2026-12-09T05:00:00Z",
      agent: "mastermind",
      message: "Planning tasks",
    },
  });
  assert.equal(state.agents.mastermind.status, "active");

  state = planRunReducer(state, {
    type: "orchestrator_event",
    event: {
      type: "agent_retry",
      timestamp: "2026-12-09T05:00:01Z",
      agent: "mastermind",
      attempt: 2,
      maxAttempts: 4,
      delayMs: 1000,
      reason: "rate_limit",
      message: "Model is busy (429), retrying in 1s...",
    },
  });
  assert.equal(state.agents.mastermind.status, "active");
  assert.match(state.agents.mastermind.currentMessage, /429/);

  state = planRunReducer(state, {
    type: "orchestrator_event",
    event: {
      type: "handoff",
      timestamp: "2026-12-09T05:00:02Z",
      from: "devils_advocate",
      to: "workhorse",
      message: "Sending budget back",
    },
  });
  assert.equal(state.activeHandoff?.from, "devils_advocate");
  assert.equal(state.activeHandoff?.to, "workhorse");

  state = planRunReducer(state, {
    type: "orchestrator_event",
    event: {
      type: "review_rejected",
      timestamp: "2026-12-09T05:00:03Z",
      round: 1,
      review: {
        verdict: "reject",
        riskScore: 70,
        summary: "Budget unbalanced",
        issues: [
          {
            id: "i1",
            taskId: "task-budget",
            severity: "high",
            problem: "Missing AV budget",
            fixInstruction: "Allocate 20% to AV",
          },
        ],
      },
    },
  });
  assert.equal(state.agents.devils_advocate.status, "rejected-warning");
  assert.equal(state.reviewRounds.length, 1);

  state = planRunReducer(state, {
    type: "orchestrator_event",
    event: {
      type: "revision_started",
      timestamp: "2026-12-09T05:00:04Z",
      round: 1,
      taskIds: ["task-budget"],
      message: "Revising budget",
    },
  });
  assert.equal(state.agents.workhorse.status, "active");

  state = planRunReducer(state, {
    type: "orchestrator_event",
    event: {
      type: "run_completed",
      timestamp: "2026-12-09T05:00:10Z",
      plan: SAMPLE_FINAL_PLAN,
    },
  });
  assert.equal(state.runStatus, "completed");
  assert.equal(state.activeHandoff, null);
  assert.equal(state.agents.devils_advocate.status, "completed");
  assert.equal(state.finalPlan?.budget.total, 30000);
});

test("planRunReducer sets error state and preserves failing agent", () => {
  const state = planRunReducer(INITIAL_PLAN_RUN_STATE, {
    type: "orchestrator_event",
    event: {
      type: "error",
      timestamp: "2026-12-09T05:00:05Z",
      agent: "workhorse",
      message: "Rate limited",
    },
  });

  assert.equal(state.runStatus, "error");
  assert.equal(state.agents.workhorse.status, "error");
  assert.equal(state.error?.agent, "workhorse");
});
