"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReviewRoundItem, RunStatus } from "@/hooks/usePlanRun";
import type { ReviewIssue } from "@/lib/schemas";
import { getReviewItemVariants } from "./motionVariants";

const SEVERITY_BADGES: Record<ReviewIssue["severity"], string> = {
  high: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  medium:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  low: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

interface ReviewPanelProps {
  rounds: ReviewRoundItem[];
  runStatus: RunStatus;
}

export function ReviewPanel({ rounds, runStatus }: ReviewPanelProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const itemVariants = getReviewItemVariants(reducedMotion);

  return (
    <section
      aria-labelledby="review-panel-heading"
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert
            className="h-5 w-5 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <h2
            id="review-panel-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Review Process
          </h2>
        </div>
        {rounds.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {rounds.length} review{rounds.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {rounds.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {runStatus === "running"
            ? "Devil's Advocate will inspect the combined draft once Workhorse finishes."
            : "Rejections, fix instructions, and rechecks from Devil's Advocate appear here."}
        </div>
      ) : (
        <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {rounds.map((round) => {
            const isApproved = round.verdict === "approve";
            return (
              <motion.article
                key={round.round}
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      Check #{round.round}
                    </span>
                    {isApproved ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approved</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {round.approvedWithWarnings
                            ? "Finalized with warnings"
                            : "Rejected — sent back to Workhorse"}
                        </span>
                      </span>
                    )}
                  </div>

                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Risk score: <strong>{round.riskScore}/100</strong>
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {round.summary}
                </p>

                {round.issues.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {round.issues.map((issue) => (
                      <li
                        key={issue.id}
                        className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase ${SEVERITY_BADGES[issue.severity]}`}
                          >
                            {issue.severity}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {issue.taskId}
                          </span>
                        </div>
                        <p className="mt-1.5 font-medium text-slate-900 dark:text-slate-100">
                          {issue.problem}
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          Fix: {issue.fixInstruction}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
