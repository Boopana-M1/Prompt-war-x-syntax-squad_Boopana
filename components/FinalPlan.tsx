"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  IndianRupee,
  ListChecks,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { RunStatus } from "@/hooks/usePlanRun";
import type { FinalPlan } from "@/lib/events";
import type { ChecklistItem } from "@/lib/schemas";
import {
  getPlanRevealContainerVariants,
  getPlanRevealItemVariants,
} from "./motionVariants";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const PRIORITY_BADGES: Record<ChecklistItem["priority"], string> = {
  high: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  medium:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  low: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

function formatPlanAsText(plan: FinalPlan): string {
  const lines: string[] = [
    `# ${plan.event.eventType} — Event Plan`,
    `Date: ${plan.event.date} | Guests: ${plan.event.guests} | Budget: ${inrFormatter.format(plan.event.budget)}`,
    `Review: ${plan.approvedWithWarnings ? "Finalized with warnings" : "Approved"} (Risk Score: ${plan.review.riskScore}/100, Revision Rounds: ${plan.rounds})`,
    "",
    `## Strategy Summary`,
    plan.summary,
    "",
    `## Schedule`,
    ...plan.schedule.items.map(
      (item) =>
        `- ${item.startTime}–${item.endTime}: ${item.activity}${item.owner ? ` (${item.owner})` : ""}${item.notes ? ` — ${item.notes}` : ""}`
    ),
    "",
    `## Budget Split (${inrFormatter.format(plan.budget.total)})`,
    ...plan.budget.categories.map(
      (cat) =>
        `- ${cat.name}: ${inrFormatter.format(cat.amount)} (${cat.percent}%)${cat.notes ? ` — ${cat.notes}` : ""}`
    ),
    "",
    `## Checklist`,
  ];

  for (const group of plan.checklist.groups) {
    lines.push(`### ${group.name}`);
    for (const item of group.items) {
      lines.push(
        `- [${item.priority.toUpperCase()}] ${item.text}${item.deadline ? ` (Due: ${item.deadline})` : ""}`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

interface FinalPlanProps {
  plan: FinalPlan | null;
  runStatus: RunStatus;
}

export function FinalPlanView({ plan, runStatus }: FinalPlanProps) {
  const [copied, setCopied] = useState(false);
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getPlanRevealContainerVariants(reducedMotion);
  const itemVariants = getPlanRevealItemVariants(reducedMotion);

  async function handleCopy() {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(formatPlanAsText(plan));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <section
      aria-labelledby="final-plan-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="final-plan-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Final Event Plan
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Practical schedule, INR budget breakdown, and grouped checklist.
          </p>
        </div>

        {plan && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Copied Plan</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Full Plan</span>
              </>
            )}
          </button>
        )}
      </div>

      {!plan ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {runStatus === "running"
            ? "Your verified schedule, budget split, and checklist will appear here once review completes..."
            : "Your finished event plan will appear here after the Agent Trio completes a run."}
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-8"
        >
          {/* Summary & Review Verdict */}
          <motion.div
            variants={itemVariants}
            className={`rounded-xl border p-4 ${
              plan.approvedWithWarnings
                ? "border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30"
                : "border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-semibold">
                {plan.approvedWithWarnings ? (
                  <>
                    <AlertTriangle
                      className="h-4 w-4 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span className="text-amber-900 dark:text-amber-200">
                      Finalized with Warnings ({plan.rounds} revision rounds)
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-900 dark:text-emerald-200">
                      Approved by Devil&apos;s Advocate ({plan.rounds} revision{" "}
                      {plan.rounds === 1 ? "round" : "rounds"})
                    </span>
                  </>
                )}
              </div>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Risk score: {plan.review.riskScore}/100
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {plan.summary}
            </p>
          </motion.div>

          {/* Schedule Timeline */}
          <motion.div variants={itemVariants}>
            <div className="mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Schedule Timeline
              </h3>
            </div>
            <ol className="space-y-3 border-l-2 border-slate-200 pl-4 dark:border-slate-800">
              {plan.schedule.items.map((item, idx) => (
                <li
                  key={`${item.startTime}-${idx}`}
                  className="relative rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                      {item.startTime} – {item.endTime}
                    </span>
                    {item.owner && (
                      <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.owner}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.activity}
                  </p>
                  {item.notes && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {item.notes}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </motion.div>

          {/* Budget Table */}
          <motion.div variants={itemVariants}>
            <div className="mb-3 flex items-center gap-2">
              <IndianRupee
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Budget Split
              </h3>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Share</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {plan.budget.categories.map((cat) => (
                    <tr key={cat.name}>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {cat.name}
                        </div>
                        {cat.notes && (
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {cat.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
                              style={{
                                width: `${Math.min(100, Math.max(0, cat.percent))}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {cat.percent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {inrFormatter.format(cat.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                      Total ({plan.budget.currency})
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      100%
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-900 dark:text-slate-100">
                      {inrFormatter.format(plan.budget.total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </motion.div>

          {/* Grouped Checklist */}
          <motion.div variants={itemVariants}>
            <div className="mb-3 flex items-center gap-2">
              <ListChecks
                className="h-4 w-4 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Preparation Checklist
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {plan.checklist.groups.map((group) => (
                <div
                  key={group.name}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {group.name}
                  </h4>
                  <ul className="mt-3 space-y-2.5">
                    {group.items.map((item, idx) => (
                      <li
                        key={`${item.text}-${idx}`}
                        className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${PRIORITY_BADGES[item.priority]}`}
                          >
                            {item.priority}
                          </span>
                          {item.deadline && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Due: {item.deadline}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 leading-relaxed text-slate-800 dark:text-slate-200">
                          {item.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </section>
  );
}
