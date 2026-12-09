import assert from "node:assert/strict";
import test from "node:test";
import type { WorkhorseDraftMap } from "../lib/agents/workhorse";
import type { OrchestratorEvent } from "../lib/events";
import { AgentCallError, callAgent } from "../lib/gemini";
import { runPlanOrchestrator } from "../lib/orchestrator";
import {
  BudgetOutputSchema,
  DevilsAdvocateOutputSchema,
  EventInputSchema,
  MastermindJsonSchema,
  MastermindOutputSchema,
  type BudgetOutput,
  type ChecklistOutput,
  type DevilsAdvocateOutput,
  type EventInput,
  type MastermindOutput,
  type ScheduleOutput,
} from "../lib/schemas";

function futureDateStr(daysAhead = 14): string {
  return new Date(Date.now() + daysAhead * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

const SAMPLE_EVENT: EventInput = {
  eventType: "College tech fest",
  date: futureDateStr(),
  budget: 50000,
  guests: 120,
};

const SAMPLE_MASTERMIND: MastermindOutput = {
  summary: "Organize a full-day college tech fest for 120 attendees within INR 50,000.",
  tasks: [
    {
      id: "task-schedule",
      type: "schedule",
      title: "Build day-of timeline",
      instructions: "Create a buffered 24h schedule including registration and teardown.",
      constraints: ["120 guests", "INR 50,000 total budget"],
    },
    {
      id: "task-budget",
      type: "budget",
      title: "Allocate INR 50,000 budget",
      instructions: "Split budget across venue, sound, food, prizes, and contingency.",
      constraints: ["Total must equal INR 50,000", "120 guests"],
    },
    {
      id: "task-checklist",
      type: "checklist",
      title: "Prepare logistics checklist",
      instructions: "List permissions, AV, catering, first aid, and cleanup items.",
      constraints: ["Ready before event date"],
    },
  ],
};

const SAMPLE_SCHEDULE: ScheduleOutput = {
  items: [
    { startTime: "08:00", endTime: "09:00", activity: "Stage & AV setup", owner: "Tech Team" },
    { startTime: "09:15", endTime: "10:00", activity: "Registration & check-in", owner: "Volunteers" },
    { startTime: "10:15", endTime: "13:00", activity: "Hackathon & keynote", owner: "Organizers" },
  ],
};

const SAMPLE_BUDGET: BudgetOutput = {
  currency: "INR",
  total: 50000,
  categories: [
    { name: "Food & Beverages", amount: 24000, percent: 48 },
    { name: "Sound & AV", amount: 12000, percent: 24 },
    { name: "Decor & Signage", amount: 8000, percent: 16 },
    { name: "Contingency & First Aid", amount: 6000, percent: 12 },
  ],
};

const SAMPLE_CHECKLIST: ChecklistOutput = {
  groups: [
    {
      name: "Permissions & Safety",
      items: [
        { text: "Confirm auditorium booking and sound NOC", priority: "high", deadline: "7 days before" },
        { text: "Stock first aid kit at registration desk", priority: "high", deadline: "1 day before" },
      ],
    },
  ],
};

test("EventInputSchema validates constraints properly", () => {
  const valid = EventInputSchema.safeParse(SAMPLE_EVENT);
  assert.equal(valid.success, true);

  const past = EventInputSchema.safeParse({
    ...SAMPLE_EVENT,
    date: "2020-01-01",
  });
  assert.equal(past.success, false);

  const tooManyGuests = EventInputSchema.safeParse({
    ...SAMPLE_EVENT,
    guests: 5001,
  });
  assert.equal(tooManyGuests.success, false);

  const zeroBudget = EventInputSchema.safeParse({
    ...SAMPLE_EVENT,
    budget: 0,
  });
  assert.equal(zeroBudget.success, false);
});

test("BudgetOutputSchema enforces category sum equals total", () => {
  assert.equal(BudgetOutputSchema.safeParse(SAMPLE_BUDGET).success, true);

  const mismatched = BudgetOutputSchema.safeParse({
    currency: "INR",
    total: 50000,
    categories: [{ name: "Food", amount: 40000, percent: 80 }],
  });
  assert.equal(mismatched.success, false);
});

test("DevilsAdvocateOutputSchema enforces reject when high severity issue exists", () => {
  const invalidApprove = DevilsAdvocateOutputSchema.safeParse({
    verdict: "approve",
    riskScore: 80,
    summary: "Looks risky",
    issues: [
      {
        id: "iss-1",
        taskId: "task-budget",
        severity: "high",
        problem: "No food budget",
        fixInstruction: "Allocate catering budget",
      },
    ],
  });
  assert.equal(invalidApprove.success, false);
});

test("callAgent retries on 429 with backoff and emits retry callback", async () => {
  let calls = 0;
  const retries: string[] = [];

  const result = await callAgent({
    agent: "mastermind",
    systemPrompt: "test",
    userPayload: SAMPLE_EVENT,
    responseSchema: MastermindJsonSchema,
    zodSchema: MastermindOutputSchema,
    onRetry: (info) => {
      retries.push(`${info.reason}:${info.message}`);
    },
    sleepFn: async () => {},
    generateJson: async () => {
      calls += 1;
      if (calls === 1) {
        const err = new Error("429 RESOURCE_EXHAUSTED");
        (err as Error & { status: number }).status = 429;
        throw err;
      }
      return JSON.stringify(SAMPLE_MASTERMIND);
    },
  });

  assert.equal(calls, 2);
  assert.equal(retries.length, 1);
  assert.match(retries[0], /^rate_limit:Model is busy \(429\)/);
  assert.equal(result.tasks.length, 3);
});

test("callAgent nudges once on invalid JSON and throws AgentCallError if still invalid", async () => {
  let calls = 0;
  let sawNudge = false;

  const recovered = await callAgent({
    agent: "mastermind",
    systemPrompt: "test",
    userPayload: SAMPLE_EVENT,
    responseSchema: MastermindJsonSchema,
    zodSchema: MastermindOutputSchema,
    sleepFn: async () => {},
    generateJson: async ({ contents }) => {
      calls += 1;
      if (calls === 1) return "{not-valid-json";
      if (contents.includes("Return valid JSON only")) sawNudge = true;
      return JSON.stringify(SAMPLE_MASTERMIND);
    },
  });

  assert.equal(calls, 2);
  assert.equal(sawNudge, true);
  assert.equal(recovered.tasks.length, 3);

  await assert.rejects(
    () =>
      callAgent({
        agent: "workhorse",
        systemPrompt: "test",
        userPayload: SAMPLE_EVENT,
        responseSchema: MastermindJsonSchema,
        zodSchema: MastermindOutputSchema,
        sleepFn: async () => {},
        generateJson: async () => "{still-broken",
      }),
    (err: unknown) => err instanceof AgentCallError && err.agent === "workhorse"
  );
});

test("Orchestrator happy path approves on first review", async () => {
  const events: OrchestratorEvent[] = [];

  for await (const evt of runPlanOrchestrator(SAMPLE_EVENT, {
    deps: {
      runMastermind: async () => SAMPLE_MASTERMIND,
      runWorkhorse: async <T extends keyof WorkhorseDraftMap>(task: {
        type: T;
      }) => {
        if (task.type === "schedule") {
          return SAMPLE_SCHEDULE as WorkhorseDraftMap[T];
        }
        if (task.type === "budget") {
          return SAMPLE_BUDGET as WorkhorseDraftMap[T];
        }
        return SAMPLE_CHECKLIST as WorkhorseDraftMap[T];
      },
      runDevilsAdvocate: async () => ({
        verdict: "approve",
        riskScore: 15,
        summary: "Plan is balanced and well-buffered.",
        issues: [],
      }),
    },
  })) {
    events.push(evt);
  }

  assert.equal(events[0].type, "run_started");
  const completed = events.at(-1);
  assert.equal(completed?.type, "run_completed");
  if (completed?.type === "run_completed") {
    assert.equal(completed.plan.rounds, 0);
    assert.equal(completed.plan.approvedWithWarnings, false);
    assert.equal(completed.plan.budget.total, 50000);
  }
});

test("Orchestrator sends ONLY flagged tasks back to Workhorse and stops at max 2 revisions", async () => {
  const workhorseCalls: Array<{ taskId: string; isRevision: boolean }> = [];
  let reviewCount = 0;
  const events: OrchestratorEvent[] = [];

  for await (const evt of runPlanOrchestrator(SAMPLE_EVENT, {
    deps: {
      runMastermind: async () => SAMPLE_MASTERMIND,
      runWorkhorse: async <T extends keyof WorkhorseDraftMap>(
        task: { id: string; type: T },
        _event: EventInput,
        opts?: { revision?: unknown }
      ) => {
        workhorseCalls.push({
          taskId: task.id,
          isRevision: Boolean(opts?.revision),
        });
        if (task.type === "schedule") {
          return SAMPLE_SCHEDULE as WorkhorseDraftMap[T];
        }
        if (task.type === "budget") {
          return SAMPLE_BUDGET as WorkhorseDraftMap[T];
        }
        return SAMPLE_CHECKLIST as WorkhorseDraftMap[T];
      },
      runDevilsAdvocate: async () => {
        reviewCount += 1;
        if (reviewCount === 1) {
          return {
            verdict: "reject",
            riskScore: 72,
            summary: "Food budget per guest is too tight.",
            issues: [
              {
                id: "iss-budget",
                taskId: "task-budget",
                severity: "high",
                problem: "Catering allocation too low",
                fixInstruction: "Increase food share from decor",
              },
            ],
          } satisfies DevilsAdvocateOutput;
        }
        return {
          verdict: "approve",
          riskScore: 22,
          summary: "Budget fix looks solid.",
          issues: [],
        } satisfies DevilsAdvocateOutput;
      },
    },
  })) {
    events.push(evt);
  }

  // Initial 3 tasks + 1 flagged task ("task-budget") on revision
  assert.deepEqual(workhorseCalls, [
    { taskId: "task-schedule", isRevision: false },
    { taskId: "task-budget", isRevision: false },
    { taskId: "task-checklist", isRevision: false },
    { taskId: "task-budget", isRevision: true },
  ]);

  const revisionEvt = events.find((e) => e.type === "revision_started");
  assert.ok(revisionEvt && revisionEvt.type === "revision_started");
  assert.deepEqual(revisionEvt.taskIds, ["task-budget"]);

  const completed = events.at(-1);
  assert.equal(completed?.type, "run_completed");
  if (completed?.type === "run_completed") {
    assert.equal(completed.plan.rounds, 1);
    assert.equal(completed.plan.approvedWithWarnings, false);
  }

  // Now verify max 2 revision rounds cap when Devil's Advocate always rejects
  const cappedEvents: OrchestratorEvent[] = [];
  let alwaysRejectCalls = 0;

  for await (const evt of runPlanOrchestrator(SAMPLE_EVENT, {
    deps: {
      runMastermind: async () => SAMPLE_MASTERMIND,
      runWorkhorse: async <T extends keyof WorkhorseDraftMap>(task: {
        type: T;
      }) => {
        if (task.type === "schedule") {
          return SAMPLE_SCHEDULE as WorkhorseDraftMap[T];
        }
        if (task.type === "budget") {
          return SAMPLE_BUDGET as WorkhorseDraftMap[T];
        }
        return SAMPLE_CHECKLIST as WorkhorseDraftMap[T];
      },
      runDevilsAdvocate: async () => {
        alwaysRejectCalls += 1;
        return {
          verdict: "reject",
          riskScore: 65,
          summary: "Still risky",
          issues: [
            {
              id: `iss-${alwaysRejectCalls}`,
              taskId: "task-checklist",
              severity: "high",
              problem: "Remaining issue",
              fixInstruction: "Fix checklist",
            },
          ],
        };
      },
    },
  })) {
    cappedEvents.push(evt);
  }

  // 1 initial review + 2 post-revision reviews = 3 total reviews
  assert.equal(alwaysRejectCalls, 3);
  const finalEvt = cappedEvents.at(-1);
  assert.equal(finalEvt?.type, "run_completed");
  if (finalEvt?.type === "run_completed") {
    assert.equal(finalEvt.plan.rounds, 2);
    assert.equal(finalEvt.plan.approvedWithWarnings, true);
    assert.equal(finalEvt.plan.review.issues.length, 1);
  }
});

test("Orchestrator emits error event naming the failed agent", async () => {
  const events: OrchestratorEvent[] = [];

  for await (const evt of runPlanOrchestrator(SAMPLE_EVENT, {
    deps: {
      runMastermind: async () => {
        throw new AgentCallError("Gemini quota exhausted", {
          agent: "mastermind",
          statusCode: 429,
        });
      },
    },
  })) {
    events.push(evt);
  }

  const errorEvt = events.at(-1);
  assert.equal(errorEvt?.type, "error");
  if (errorEvt?.type === "error") {
    assert.equal(errorEvt.agent, "mastermind");
    assert.match(errorEvt.message, /Gemini quota exhausted/);
  }
});
