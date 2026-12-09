import { runDevilsAdvocate } from "./agents/devilsAdvocate";
import { runMastermind } from "./agents/mastermind";
import { runWorkhorse, type WorkhorseDraftMap } from "./agents/workhorse";
import type {
  ActivityLogEntry,
  AgentId,
  FinalPlan,
  OrchestratorEvent,
} from "./events";
import { AgentCallError, type AgentRetryInfo, type GenerateJsonFn } from "./gemini";
import type {
  DevilsAdvocateOutput,
  EventInput,
  MastermindOutput,
  MastermindTask,
  ReviewIssue,
  TaskType,
} from "./schemas";

const MAX_REVISION_ROUNDS = 2;

export interface OrchestratorDeps {
  runMastermind?: typeof runMastermind;
  runWorkhorse?: typeof runWorkhorse;
  runDevilsAdvocate?: typeof runDevilsAdvocate;
  generateJson?: GenerateJsonFn;
}

export interface OrchestratorOptions {
  signal?: AbortSignal;
  deps?: OrchestratorDeps;
}

function nowIso(): string {
  return new Date().toISOString();
}

const DRAFT_LABELS: Record<TaskType, string> = {
  schedule: "Drafting the event schedule",
  budget: "Drafting the budget split",
  checklist: "Building the preparation checklist",
};

const REVISION_LABELS: Record<TaskType, string> = {
  schedule: "Revising the event schedule",
  budget: "Revising the budget split",
  checklist: "Updating the preparation checklist",
};

function describeEvent(event: OrchestratorEvent): string {
  switch (event.type) {
    case "run_started":
      return `Started planning ${event.event.eventType} for ${event.event.guests} guests (INR ${event.event.budget.toLocaleString("en-IN")}) on ${event.event.date}.`;
    case "agent_started":
    case "agent_completed":
    case "agent_retry":
    case "revision_started":
      return event.message;
    case "handoff":
      return event.message ?? `Handoff from ${event.from} to ${event.to}.`;
    case "review_rejected":
      return `Devil's Advocate flagged ${event.review.issues.length} issue(s) (risk score ${event.review.riskScore}/100).`;
    case "review_approved":
      return event.approvedWithWarnings
        ? `Plan finalized with warnings after max revision rounds (risk score ${event.review.riskScore}/100).`
        : `Devil's Advocate approved the plan (risk score ${event.review.riskScore}/100).`;
    case "run_completed":
      return "Event plan completed and ready.";
    case "error":
      return event.message;
  }
}

function extractAgentFromEvent(event: OrchestratorEvent): AgentId | undefined {
  switch (event.type) {
    case "agent_started":
    case "agent_completed":
    case "agent_retry":
      return event.agent;
    case "handoff":
      return event.from;
    case "review_rejected":
    case "review_approved":
      return "devils_advocate";
    case "revision_started":
      return "workhorse";
    case "error":
      return event.agent;
    default:
      return undefined;
  }
}

function resolveFlaggedTasks(
  tasks: MastermindTask[],
  issues: ReviewIssue[]
): Map<string, ReviewIssue[]> {
  const byTaskId = new Map<string, ReviewIssue[]>();

  for (const issue of issues) {
    const matched =
      tasks.find((t) => t.id === issue.taskId) ??
      tasks.find((t) => t.type === issue.taskId);
    const targetId = matched ? matched.id : tasks[0].id;
    const existing = byTaskId.get(targetId) ?? [];
    existing.push(issue);
    byTaskId.set(targetId, existing);
  }

  return byTaskId;
}

function findTaskByType<T extends TaskType>(
  tasks: MastermindTask[],
  type: T
): MastermindTask & { type: T } {
  const task = tasks.find((t): t is MastermindTask & { type: T } => t.type === type);
  if (!task) {
    throw new AgentCallError(`Mastermind did not return a ${type} task.`, {
      agent: "mastermind",
    });
  }
  return task;
}

export async function runOrchestrator(
  event: EventInput,
  onEvent: (event: OrchestratorEvent) => void | Promise<void>,
  options?: OrchestratorOptions
): Promise<FinalPlan> {
  const signal = options?.signal;
  const execMastermind = options?.deps?.runMastermind ?? runMastermind;
  const execWorkhorse = options?.deps?.runWorkhorse ?? runWorkhorse;
  const execDevilsAdvocate =
    options?.deps?.runDevilsAdvocate ?? runDevilsAdvocate;
  const generateJson = options?.deps?.generateJson;

  const log: ActivityLogEntry[] = [];
  let currentAgent: AgentId = "mastermind";

  const emit = async (evt: OrchestratorEvent) => {
    log.push({
      timestamp: evt.timestamp,
      agent: extractAgentFromEvent(evt),
      type: evt.type,
      message: describeEvent(evt),
    });
    await onEvent(evt);
  };

  const makeRetryHandler =
    (agent: AgentId) => async (info: AgentRetryInfo) => {
      await emit({
        type: "agent_retry",
        timestamp: nowIso(),
        agent,
        attempt: info.attempt,
        maxAttempts: info.maxAttempts,
        delayMs: info.delayMs,
        reason: info.reason,
        message: info.message,
      });
    };

  try {
    await emit({
      type: "run_started",
      timestamp: nowIso(),
      event,
    });

    // 1. Mastermind breaks down the event request into 3 tasks
    currentAgent = "mastermind";
    await emit({
      type: "agent_started",
      timestamp: nowIso(),
      agent: "mastermind",
      message: `Planning strategy and breaking down tasks for ${event.eventType}`,
    });

    const mastermindPlan: MastermindOutput = await execMastermind(event, {
      onRetry: makeRetryHandler("mastermind"),
      signal,
      generateJson,
    });

    await emit({
      type: "agent_completed",
      timestamp: nowIso(),
      agent: "mastermind",
      message: "Strategy ready with 3 tasks (schedule, budget, checklist)",
    });

    await emit({
      type: "handoff",
      timestamp: nowIso(),
      from: "mastermind",
      to: "workhorse",
      message: "Handing tasks over to Workhorse for execution",
    });

    // 2. Workhorse completes each task sequentially for clear live streaming
    currentAgent = "workhorse";
    const scheduleTask = findTaskByType(mastermindPlan.tasks, "schedule");
    const budgetTask = findTaskByType(mastermindPlan.tasks, "budget");
    const checklistTask = findTaskByType(mastermindPlan.tasks, "checklist");

    const drafts: Partial<WorkhorseDraftMap> = {};

    for (const task of mastermindPlan.tasks) {
      await emit({
        type: "agent_started",
        timestamp: nowIso(),
        agent: "workhorse",
        taskId: task.id,
        taskType: task.type,
        message: DRAFT_LABELS[task.type],
      });

      const draft = await execWorkhorse(task, event, {
        onRetry: makeRetryHandler("workhorse"),
        signal,
        generateJson,
      });

      if (task.type === "schedule") {
        drafts.schedule = draft as WorkhorseDraftMap["schedule"];
      } else if (task.type === "budget") {
        drafts.budget = draft as WorkhorseDraftMap["budget"];
      } else {
        drafts.checklist = draft as WorkhorseDraftMap["checklist"];
      }

      await emit({
        type: "agent_completed",
        timestamp: nowIso(),
        agent: "workhorse",
        taskId: task.id,
        taskType: task.type,
        message: `Completed ${task.type} draft`,
      });
    }

    const completeDraft: WorkhorseDraftMap = {
      schedule: drafts.schedule!,
      budget: drafts.budget!,
      checklist: drafts.checklist!,
    };

    // 3. Review & revision loop (initial review + up to 2 revision rounds)
    let revisionRound = 0;
    let latestReview: DevilsAdvocateOutput;
    let approvedWithWarnings = false;

    while (true) {
      await emit({
        type: "handoff",
        timestamp: nowIso(),
        from: "workhorse",
        to: "devils_advocate",
        message:
          revisionRound === 0
            ? "Sending combined draft to Devil's Advocate for review"
            : `Sending revised draft (round ${revisionRound}) back for re-verification`,
      });

      currentAgent = "devils_advocate";
      const reviewNumber = revisionRound + 1;
      await emit({
        type: "agent_started",
        timestamp: nowIso(),
        agent: "devils_advocate",
        round: reviewNumber,
        message:
          revisionRound === 0
            ? "Auditing schedule, budget, and checklist for risks"
            : `Re-checking fixes after revision round ${revisionRound}`,
      });

      latestReview = await execDevilsAdvocate(
        {
          event,
          tasks: mastermindPlan.tasks,
          draft: completeDraft,
          round: reviewNumber,
        },
        {
          onRetry: makeRetryHandler("devils_advocate"),
          signal,
          generateJson,
        }
      );

      await emit({
        type: "agent_completed",
        timestamp: nowIso(),
        agent: "devils_advocate",
        round: reviewNumber,
        message:
          latestReview.verdict === "approve"
            ? "Review complete: plan approved"
            : `Review complete: ${latestReview.issues.length} issue(s) found`,
      });

      if (latestReview.verdict === "approve") {
        await emit({
          type: "review_approved",
          timestamp: nowIso(),
          round: reviewNumber,
          approvedWithWarnings: false,
          review: latestReview,
        });
        break;
      }

      await emit({
        type: "review_rejected",
        timestamp: nowIso(),
        round: reviewNumber,
        review: latestReview,
      });

      if (revisionRound >= MAX_REVISION_ROUNDS) {
        approvedWithWarnings = true;
        await emit({
          type: "review_approved",
          timestamp: nowIso(),
          round: reviewNumber,
          approvedWithWarnings: true,
          review: latestReview,
        });
        break;
      }

      revisionRound += 1;
      const issuesByTask = resolveFlaggedTasks(
        mastermindPlan.tasks,
        latestReview.issues
      );
      const flaggedTaskIds = Array.from(issuesByTask.keys());

      await emit({
        type: "handoff",
        timestamp: nowIso(),
        from: "devils_advocate",
        to: "workhorse",
        message: `Sending ${flaggedTaskIds.length} flagged task(s) back to Workhorse`,
      });

      currentAgent = "workhorse";
      await emit({
        type: "revision_started",
        timestamp: nowIso(),
        round: revisionRound,
        taskIds: flaggedTaskIds,
        message: `Starting revision round ${revisionRound} for ${flaggedTaskIds.length} flagged task(s)`,
      });

      for (const task of mastermindPlan.tasks) {
        const taskIssues = issuesByTask.get(task.id);
        if (!taskIssues || taskIssues.length === 0) {
          continue;
        }

        await emit({
          type: "agent_started",
          timestamp: nowIso(),
          agent: "workhorse",
          taskId: task.id,
          taskType: task.type,
          round: revisionRound,
          message: `${REVISION_LABELS[task.type]} (round ${revisionRound})`,
        });

        const previousDraft =
          task.type === "schedule"
            ? completeDraft.schedule
            : task.type === "budget"
              ? completeDraft.budget
              : completeDraft.checklist;

        const revised = await execWorkhorse(task, event, {
          revision: {
            previousDraft,
            issues: taskIssues,
          },
          onRetry: makeRetryHandler("workhorse"),
          signal,
          generateJson,
        });

        if (task.type === "schedule") {
          completeDraft.schedule = revised as WorkhorseDraftMap["schedule"];
        } else if (task.type === "budget") {
          completeDraft.budget = revised as WorkhorseDraftMap["budget"];
        } else {
          completeDraft.checklist = revised as WorkhorseDraftMap["checklist"];
        }

        await emit({
          type: "agent_completed",
          timestamp: nowIso(),
          agent: "workhorse",
          taskId: task.id,
          taskType: task.type,
          round: revisionRound,
          message: `Completed ${task.type} revision (round ${revisionRound})`,
        });
      }
    }

    // Keep explicit reference so TypeScript checks all 3 tasks remain present
    void scheduleTask;
    void budgetTask;
    void checklistTask;

    const finalPlan: FinalPlan = {
      event,
      summary: mastermindPlan.summary,
      schedule: completeDraft.schedule,
      budget: completeDraft.budget,
      checklist: completeDraft.checklist,
      review: latestReview,
      approvedWithWarnings,
      rounds: revisionRound,
      log,
    };

    await emit({
      type: "run_completed",
      timestamp: nowIso(),
      plan: finalPlan,
    });

    return finalPlan;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    const failedAgent =
      error instanceof AgentCallError && error.agent ? error.agent : currentAgent;
    const message =
      error instanceof AgentCallError
        ? error.message
        : "An unexpected error occurred while generating the event plan.";

    await emit({
      type: "error",
      timestamp: nowIso(),
      agent: failedAgent,
      message,
    });

    throw error;
  }
}

/**
 * Async generator wrapper around runOrchestrator that yields every event
 * (including live retry notifications) as soon as it is emitted.
 */
export async function* runPlanOrchestrator(
  event: EventInput,
  options?: OrchestratorOptions
): AsyncGenerator<OrchestratorEvent, void, void> {
  const queue: OrchestratorEvent[] = [];
  let notify: (() => void) | null = null;
  let done = false;
  let failure: unknown = null;

  const wake = () => {
    if (notify) {
      const resolve = notify;
      notify = null;
      resolve();
    }
  };

  const runner = runOrchestrator(
    event,
    (evt) => {
      queue.push(evt);
      wake();
    },
    options
  )
    .then(() => {
      done = true;
      wake();
    })
    .catch((err) => {
      failure = err;
      done = true;
      wake();
    });

  while (!done || queue.length > 0) {
    if (queue.length > 0) {
      yield queue.shift()!;
      continue;
    }
    await new Promise<void>((resolve) => {
      notify = resolve;
    });
  }

  await runner.catch(() => {
    // Error event was already emitted unless aborted by client disconnect
  });

  if (
    failure &&
    failure instanceof Error &&
    failure.name === "AbortError"
  ) {
    return;
  }
}
