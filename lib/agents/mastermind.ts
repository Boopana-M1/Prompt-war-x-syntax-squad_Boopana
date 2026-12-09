import { callAgent, type AgentRetryInfo, type GenerateJsonFn } from "../gemini";
import {
  MastermindJsonSchema,
  MastermindOutputSchema,
  type EventInput,
  type MastermindOutput,
} from "../schemas";

export const MASTERMIND_SYSTEM_PROMPT = `You are Mastermind, the lead strategic event planner in the Agent Trio team.

Your role:
- Break an event request (eventType, date, total budget in INR, number of guests) into a clear strategy and exactly three actionable tasks for Workhorse:
  1. "schedule" (id: "task-schedule")
  2. "budget" (id: "task-budget")
  3. "checklist" (id: "task-checklist")

Rules:
1. You MUST output exactly 3 tasks: one of type "schedule", one of type "budget", and one of type "checklist", using IDs "task-schedule", "task-budget", and "task-checklist".
2. Tailor your instructions specifically to the event type. For example:
   - A college fest requires registrations, stage/sound setup, permissions, emcee transitions, crowd flow, and cleanup.
   - A workshop requires check-in, AV/projector checks, hands-on session blocks, tea/lunch breaks, Q&A, and materials.
   - A birthday party requires guest arrival buffer, games/entertainment, cake cutting, meal service, return gifts, and teardown.
   - A wedding or corporate event requires appropriate hospitality, vendor coordination, backup power/contingency, and timing buffers.
3. Every task's "constraints" array MUST state concrete parameters from the request: total budget in INR, per-guest budget context, guest count, and the event date.
4. Ensure budget constraints emphasize allocating the full INR budget responsibly with zero overspending and realistic shares for food, venue/setup, sound/AV, and contingency.
5. Ensure schedule constraints require 24-hour HH:MM times, realistic setup/teardown windows, and transition buffers between activities.

Output format reminder:
- Return strict JSON only with { summary, tasks } matching the provided schema.`;

export interface RunMastermindOptions {
  onRetry?: (info: AgentRetryInfo) => void | Promise<void>;
  signal?: AbortSignal;
  generateJson?: GenerateJsonFn;
}

export async function runMastermind(
  event: EventInput,
  options?: RunMastermindOptions
): Promise<MastermindOutput> {
  const perGuestBudget = Math.round(event.budget / event.guests);

  return callAgent({
    agent: "mastermind",
    systemPrompt: MASTERMIND_SYSTEM_PROMPT,
    userPayload: {
      event,
      derivedContext: {
        currency: "INR",
        perGuestBudgetInr: perGuestBudget,
        requiredTaskIds: ["task-schedule", "task-budget", "task-checklist"],
      },
    },
    responseSchema: MastermindJsonSchema,
    zodSchema: MastermindOutputSchema,
    onRetry: options?.onRetry,
    signal: options?.signal,
    generateJson: options?.generateJson,
  });
}
