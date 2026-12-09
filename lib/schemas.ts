import { Type, type Schema } from "@google/genai";
import { z } from "zod";

export const TASK_TYPES = ["schedule", "budget", "checklist"] as const;
export const TaskTypeSchema = z.enum(TASK_TYPES);
export type TaskType = z.infer<typeof TaskTypeSchema>;

/**
 * Validates that a YYYY-MM-DD date string represents a real calendar date
 * and is not in the past. Uses a 12-hour grace window before UTC midnight so
 * users in western timezones selecting "today" are never falsely rejected,
 * while yesterday and earlier dates are consistently rejected.
 */
export function isValidFutureOrTodayDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return false;
  }

  const minAllowedDate = new Date(Date.now() - 12 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return dateStr >= minAllowedDate;
}

export const EventInputSchema = z.object({
  eventType: z
    .string()
    .trim()
    .min(2, "Event type must be at least 2 characters")
    .max(100, "Event type must be 100 characters or fewer"),
  date: z
    .string()
    .trim()
    .refine(isValidFutureOrTodayDate, "Please choose today or a future date (YYYY-MM-DD)"),
  budget: z.coerce
    .number()
    .finite("Budget must be a valid number")
    .gt(0, "Budget must be greater than 0 INR")
    .max(1_000_000_000, "Budget exceeds maximum supported limit"),
  guests: z.coerce
    .number()
    .int("Guest count must be a whole number")
    .min(1, "At least 1 guest is required")
    .max(5000, "Maximum 5,000 guests supported"),
});

export type EventInput = z.infer<typeof EventInputSchema>;

// ---------------------------------------------------------------------------
// Mastermind schemas
// ---------------------------------------------------------------------------

export const MastermindTaskSchema = z.object({
  id: z.string().trim().min(1),
  type: TaskTypeSchema,
  title: z.string().trim().min(1),
  instructions: z.string().trim().min(1),
  constraints: z.array(z.string().trim().min(1)).min(1),
});

export type MastermindTask = z.infer<typeof MastermindTaskSchema>;

export const MastermindOutputSchema = z.object({
  summary: z.string().trim().min(1),
  tasks: z
    .array(MastermindTaskSchema)
    .length(3, "Mastermind must produce exactly 3 tasks")
    .refine(
      (tasks) => {
        const types = new Set(tasks.map((t) => t.type));
        return (
          types.size === 3 &&
          types.has("schedule") &&
          types.has("budget") &&
          types.has("checklist")
        );
      },
      {
        message:
          "Mastermind tasks must include one each of schedule, budget, and checklist",
      }
    )
    .refine(
      (tasks) => new Set(tasks.map((t) => t.id)).size === tasks.length,
      { message: "Mastermind task IDs must be unique" }
    ),
});

export type MastermindOutput = z.infer<typeof MastermindOutputSchema>;

export const MastermindJsonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: "Concise overview of the event strategy tailored to the event type.",
    },
    tasks: {
      type: Type.ARRAY,
      description:
        "Exactly three tasks: one schedule, one budget, and one checklist task.",
      minItems: "3",
      maxItems: "3",
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Short unique task identifier, e.g. task-schedule, task-budget, task-checklist.",
          },
          type: {
            type: Type.STRING,
            format: "enum",
            enum: ["schedule", "budget", "checklist"],
          },
          title: { type: Type.STRING },
          instructions: { type: Type.STRING },
          constraints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ["id", "type", "title", "instructions", "constraints"],
      },
    },
  },
  required: ["summary", "tasks"],
};

// ---------------------------------------------------------------------------
// Workhorse schemas (schedule, budget, checklist)
// ---------------------------------------------------------------------------

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ScheduleItemSchema = z.object({
  startTime: z
    .string()
    .trim()
    .regex(TIME_24H_REGEX, "startTime must be 24h HH:MM format"),
  endTime: z
    .string()
    .trim()
    .regex(TIME_24H_REGEX, "endTime must be 24h HH:MM format"),
  activity: z.string().trim().min(1),
  owner: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const ScheduleOutputSchema = z.object({
  items: z.array(ScheduleItemSchema).min(1, "Schedule must have at least 1 item"),
});

export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;
export type ScheduleOutput = z.infer<typeof ScheduleOutputSchema>;

export const ScheduleJsonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          startTime: {
            type: Type.STRING,
            description: "24-hour time in HH:MM format, e.g. 09:30",
          },
          endTime: {
            type: Type.STRING,
            description: "24-hour time in HH:MM format, e.g. 10:30",
          },
          activity: { type: Type.STRING },
          owner: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: ["startTime", "endTime", "activity"],
      },
    },
  },
  required: ["items"],
};

export const BudgetCategorySchema = z.object({
  name: z.string().trim().min(1),
  amount: z.number().nonnegative(),
  percent: z.number().min(0).max(100),
  notes: z.string().trim().optional(),
});

export const BudgetOutputSchema = z
  .object({
    currency: z.literal("INR"),
    total: z.number().positive(),
    categories: z
      .array(BudgetCategorySchema)
      .min(1, "Budget must include at least 1 category"),
  })
  .superRefine((data, ctx) => {
    const sum = data.categories.reduce((acc, cat) => acc + cat.amount, 0);
    if (Math.abs(sum - data.total) > 0.01) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["categories"],
        message: `Category amounts sum to ${sum}, which must equal total ${data.total}`,
      });
    }
  });

export type BudgetCategory = z.infer<typeof BudgetCategorySchema>;
export type BudgetOutput = z.infer<typeof BudgetOutputSchema>;

export const BudgetJsonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    currency: {
      type: Type.STRING,
      format: "enum",
      enum: ["INR"],
    },
    total: {
      type: Type.NUMBER,
      description: "Total allocated budget in INR.",
    },
    categories: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          amount: {
            type: Type.NUMBER,
            description: "Amount in INR; all category amounts must sum exactly to total.",
          },
          percent: {
            type: Type.NUMBER,
            description: "Percentage of total budget (0-100).",
          },
          notes: { type: Type.STRING },
        },
        required: ["name", "amount", "percent"],
      },
    },
  },
  required: ["currency", "total", "categories"],
};

export const ChecklistItemSchema = z.object({
  text: z.string().trim().min(1),
  priority: z.enum(["high", "medium", "low"]),
  deadline: z.string().trim().optional(),
});

export const ChecklistGroupSchema = z.object({
  name: z.string().trim().min(1),
  items: z.array(ChecklistItemSchema).min(1),
});

export const ChecklistOutputSchema = z.object({
  groups: z
    .array(ChecklistGroupSchema)
    .min(1, "Checklist must include at least 1 group"),
});

export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type ChecklistGroup = z.infer<typeof ChecklistGroupSchema>;
export type ChecklistOutput = z.infer<typeof ChecklistOutputSchema>;

export const ChecklistJsonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    groups: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                priority: {
                  type: Type.STRING,
                  format: "enum",
                  enum: ["high", "medium", "low"],
                },
                deadline: { type: Type.STRING },
              },
              required: ["text", "priority"],
            },
          },
        },
        required: ["name", "items"],
      },
    },
  },
  required: ["groups"],
};

// ---------------------------------------------------------------------------
// Devil's Advocate schemas
// ---------------------------------------------------------------------------

export const ReviewIssueSchema = z.object({
  id: z.string().trim().min(1),
  taskId: z.string().trim().min(1),
  severity: z.enum(["low", "medium", "high"]),
  problem: z.string().trim().min(1),
  fixInstruction: z.string().trim().min(1),
});

export const DevilsAdvocateOutputSchema = z
  .object({
    verdict: z.enum(["approve", "reject"]),
    riskScore: z.number().min(0).max(100),
    summary: z.string().trim().min(1),
    issues: z.array(ReviewIssueSchema),
  })
  .superRefine((data, ctx) => {
    const hasHigh = data.issues.some((issue) => issue.severity === "high");
    if (hasHigh && data.verdict !== "reject") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["verdict"],
        message: 'verdict must be "reject" whenever a high-severity issue exists',
      });
    }
    if (data.verdict === "reject" && data.issues.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["issues"],
        message: 'Rejected reviews must include at least one issue explaining what to fix',
      });
    }
  });

export type ReviewIssue = z.infer<typeof ReviewIssueSchema>;
export type DevilsAdvocateOutput = z.infer<typeof DevilsAdvocateOutputSchema>;

export const DevilsAdvocateJsonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      format: "enum",
      enum: ["approve", "reject"],
    },
    riskScore: {
      type: Type.NUMBER,
      description: "Overall plan risk score from 0 (lowest risk) to 100 (highest risk).",
    },
    summary: { type: Type.STRING },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          taskId: {
            type: Type.STRING,
            description: "The ID of the specific task from Mastermind that has this issue.",
          },
          severity: {
            type: Type.STRING,
            format: "enum",
            enum: ["low", "medium", "high"],
          },
          problem: { type: Type.STRING },
          fixInstruction: { type: Type.STRING },
        },
        required: ["id", "taskId", "severity", "problem", "fixInstruction"],
      },
    },
  },
  required: ["verdict", "riskScore", "summary", "issues"],
};
