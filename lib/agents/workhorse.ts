import { callAgent, type AgentRetryInfo, type GenerateJsonFn } from "../gemini";
import {
  BudgetJsonSchema,
  BudgetOutputSchema,
  ChecklistJsonSchema,
  ChecklistOutputSchema,
  ScheduleJsonSchema,
  ScheduleOutputSchema,
  type BudgetOutput,
  type ChecklistOutput,
  type EventInput,
  type MastermindTask,
  type ReviewIssue,
  type ScheduleOutput,
  type TaskType,
} from "../schemas";

export type WorkhorseDraft = ScheduleOutput | BudgetOutput | ChecklistOutput;

export type WorkhorseDraftMap = {
  schedule: ScheduleOutput;
  budget: BudgetOutput;
  checklist: ChecklistOutput;
};

const WORKHORSE_TASK_RULES: Record<TaskType, string> = {
  schedule: `Task-specific rules (SCHEDULE):
- Output { items: [{ startTime, endTime, activity, owner?, notes? }] }.
- Use strict 24-hour HH:MM format (e.g., "09:00", "14:30") in chronological order.
- Never create overlapping times, and ensure endTime is after startTime.
- Include explicit setup/sound-check time before guests arrive, transition buffers (10-15 min) between major blocks, meal/refreshment breaks, and post-event teardown/cleanup.
- Keep activities within sensible hours for the event type.`,

  budget: `Task-specific rules (BUDGET):
- Output { currency: "INR", total, categories: [{ name, amount, percent, notes? }] }.
- Set total equal to the exact event budget in INR (do not exceed it).
- Every category amount must be a realistic whole-number INR allocation for the guest count and event type.
- CRITICAL MATH CHECK: The sum of all category "amount" values MUST equal "total" to the exact rupee, and category "percent" values should match (amount / total * 100) rounded cleanly.
- Include realistic essential categories (e.g., Venue & Setup, Food & Beverages, Sound/AV/Lighting, Decor/Materials, Operations/Safety/First Aid, Contingency/Buffer).`,

  checklist: `Task-specific rules (CHECKLIST):
- Output { groups: [{ name, items: [{ text, priority: "high" | "medium" | "low", deadline? }] }] }.
- Group tasks logically (e.g., Permissions & Venue, Vendors & Catering, Tech/AV & Logistics, Safety/First Aid & Cleanup, Day-Of Execution).
- Make every item concrete and actionable with sensible deadlines relative to the event date (e.g., "2 weeks before", "3 days before", "Event morning").`,
};

export function buildWorkhorseSystemPrompt(
  taskType: TaskType,
  isRevision: boolean
): string {
  const revisionBlock = isRevision
    ? `\nRevision rules:
- You are revising an existing draft based on Devil's Advocate issues.
- Fix ONLY the exact problems described in the issues and follow each fixInstruction carefully.
- Preserve all valid, unrelated parts of previousDraft without rewriting them unnecessarily.`
    : "";

  return `You are Workhorse, the execution specialist in the Agent Trio team.

Your role:
- Complete the single assigned Mastermind task accurately, practically, and ready for immediate real-world use in India (INR budget, realistic local event logistics).

${WORKHORSE_TASK_RULES[taskType]}${revisionBlock}

Output format reminder:
- Return strict JSON only matching the provided response schema.`;
}

export interface RunWorkhorseOptions {
  revision?: {
    previousDraft: WorkhorseDraft;
    issues: ReviewIssue[];
  };
  onRetry?: (info: AgentRetryInfo) => void | Promise<void>;
  signal?: AbortSignal;
  generateJson?: GenerateJsonFn;
}

export async function runWorkhorse<T extends TaskType>(
  task: MastermindTask & { type: T },
  event: EventInput,
  options?: RunWorkhorseOptions
): Promise<WorkhorseDraftMap[T]> {
  const isRevision = Boolean(options?.revision);
  const systemPrompt = buildWorkhorseSystemPrompt(task.type, isRevision);

  const userPayload = isRevision
    ? {
        event,
        task,
        previousDraft: options?.revision?.previousDraft,
        critiqueToFix: options?.revision?.issues,
      }
    : {
        event,
        task,
      };

  const common = {
    agent: "workhorse" as const,
    systemPrompt,
    userPayload,
    onRetry: options?.onRetry,
    signal: options?.signal,
    generateJson: options?.generateJson,
  };

  if (task.type === "schedule") {
    return (await callAgent({
      ...common,
      responseSchema: ScheduleJsonSchema,
      zodSchema: ScheduleOutputSchema,
    })) as WorkhorseDraftMap[T];
  }

  if (task.type === "budget") {
    return (await callAgent({
      ...common,
      responseSchema: BudgetJsonSchema,
      zodSchema: BudgetOutputSchema,
    })) as WorkhorseDraftMap[T];
  }

  return (await callAgent({
    ...common,
    responseSchema: ChecklistJsonSchema,
    zodSchema: ChecklistOutputSchema,
  })) as WorkhorseDraftMap[T];
}
