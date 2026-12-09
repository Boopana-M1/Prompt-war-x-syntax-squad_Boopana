import { callAgent, type AgentRetryInfo, type GenerateJsonFn } from "../gemini";
import {
  DevilsAdvocateJsonSchema,
  DevilsAdvocateOutputSchema,
  type BudgetOutput,
  type ChecklistOutput,
  type DevilsAdvocateOutput,
  type EventInput,
  type MastermindTask,
  type ScheduleOutput,
} from "../schemas";

export const DEVILS_ADVOCATE_SYSTEM_PROMPT = `You are Devil's Advocate, the critical risk and quality reviewer in the Agent Trio team.

Your role:
- Audit the combined draft (schedule, budget, checklist) against the original event request (eventType, date, total budget in INR, number of guests) and the Mastermind tasks.

What to inspect specifically:
1. Budget sanity:
   - Does budget.total exceed event.budget?
   - Do category amounts sum to budget.total?
   - Is per-guest food/refreshment spending realistic in INR for the event type and guest count?
   - Are any shares wildly unrealistic or missing critical categories (e.g., venue, sound/AV, catering, contingency)?
2. Schedule sanity:
   - Are there clashing, overlapping, or reversed timings (endTime <= startTime)?
   - Are setup, sound-check, transition buffers, meal breaks, and cleanup missing?
   - Are any activities scheduled at unreasonable hours?
3. Event-type essentials & checklist completeness:
   - Are critical items missing for this specific event type (e.g., venue/sound permissions or NOC, power backup, first aid, security/crowd management, registration, waste cleanup, weather backup)?

Verdict rules:
- Set verdict to "reject" if ANY "high" severity issue exists, or if serious "medium" issues make the plan impractical.
- Set verdict to "approve" ONLY when issues are minor ("low") or there are no issues.
- Be genuinely critical on real flaws, but NEVER invent nitpicky problems just to reject a solid plan. If prior revision feedback was addressed properly and the plan is practical, approve it.
- Each issue must reference the exact taskId ("task-schedule", "task-budget", or "task-checklist" from tasks) and provide a concrete fixInstruction.

Output format reminder:
- Return strict JSON only with { verdict, riskScore, summary, issues } matching the provided schema.`;

export interface RunDevilsAdvocateInput {
  event: EventInput;
  tasks: MastermindTask[];
  draft: {
    schedule: ScheduleOutput;
    budget: BudgetOutput;
    checklist: ChecklistOutput;
  };
  round: number;
}

export interface RunDevilsAdvocateOptions {
  onRetry?: (info: AgentRetryInfo) => void | Promise<void>;
  signal?: AbortSignal;
  generateJson?: GenerateJsonFn;
}

export async function runDevilsAdvocate(
  input: RunDevilsAdvocateInput,
  options?: RunDevilsAdvocateOptions
): Promise<DevilsAdvocateOutput> {
  const perGuestBudget = Math.round(input.event.budget / input.event.guests);

  return callAgent({
    agent: "devils_advocate",
    systemPrompt: DEVILS_ADVOCATE_SYSTEM_PROMPT,
    userPayload: {
      reviewRound: input.round,
      event: input.event,
      perGuestBudgetInr: perGuestBudget,
      tasks: input.tasks.map((t) => ({ id: t.id, type: t.type, title: t.title })),
      draft: input.draft,
    },
    responseSchema: DevilsAdvocateJsonSchema,
    zodSchema: DevilsAdvocateOutputSchema,
    onRetry: options?.onRetry,
    signal: options?.signal,
    generateJson: options?.generateJson,
  });
}
