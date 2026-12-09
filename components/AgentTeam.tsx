"use client";

import { CheckCircle2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { PlanRunState } from "@/hooks/usePlanRun";
import { AgentCard } from "./AgentCard";
import { AgentConnections } from "./AgentConnections";
import { approvalRingVariants } from "./motionVariants";

interface AgentTeamProps {
  state: PlanRunState;
}

export function AgentTeam({ state }: AgentTeamProps) {
  const reducedMotion = Boolean(useReducedMotion());

  const isCleanlyApproved =
    state.runStatus === "completed" &&
    state.finalPlan !== null &&
    !state.finalPlan.approvedWithWarnings;

  const rejectionCount = state.reviewRounds.filter(
    (round) => round.verdict === "reject"
  ).length;

  const liveAnnouncement =
    state.runStatus === "idle"
      ? "AI planning team ready."
      : state.runStatus === "error"
        ? `Planning stopped with error: ${state.error?.message ?? "Unknown error"}`
        : state.runStatus === "completed"
          ? isCleanlyApproved
            ? "Plan approved and complete."
            : "Plan finalized with advisories."
          : `Mastermind: ${state.agents.mastermind.status}, Workhorse: ${state.agents.workhorse.status}, Devil's Advocate: ${state.agents.devils_advocate.status}.`;

  return (
    <section
      aria-labelledby="agent-team-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="agent-team-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            AI Planning Team
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Live collaboration status driven directly by backend orchestrator events.
          </p>
        </div>

        {isCleanlyApproved && (
          <motion.div
            initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reducedMotion ? 0.15 : 0.35, ease: "easeOut" }}
            className="relative inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            {!reducedMotion && (
              <motion.span
                aria-hidden="true"
                variants={approvalRingVariants}
                initial="initial"
                animate="animate"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400"
              />
            )}
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Team Approved Plan</span>
          </motion.div>
        )}
      </div>

      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="flex flex-col items-stretch lg:grid lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-center">
        <AgentCard
          agentId="mastermind"
          index={0}
          status={state.agents.mastermind.status}
          currentMessage={state.agents.mastermind.currentMessage}
          approvedCalmState={isCleanlyApproved}
        />

        <AgentConnections
          from="mastermind"
          to="workhorse"
          activeHandoff={state.activeHandoff}
        />

        <AgentCard
          agentId="workhorse"
          index={1}
          status={state.agents.workhorse.status}
          currentMessage={state.agents.workhorse.currentMessage}
          approvedCalmState={isCleanlyApproved}
        />

        <AgentConnections
          from="workhorse"
          to="devils_advocate"
          activeHandoff={state.activeHandoff}
        />

        <AgentCard
          agentId="devils_advocate"
          index={2}
          status={state.agents.devils_advocate.status}
          currentMessage={state.agents.devils_advocate.currentMessage}
          approvedCalmState={isCleanlyApproved}
          rejectionKey={rejectionCount}
        />
      </div>
    </section>
  );
}
