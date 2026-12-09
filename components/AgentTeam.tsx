"use client";

import { CheckCircle2 } from "lucide-react";
import type { PlanRunState } from "@/hooks/usePlanRun";
import { AgentCard } from "./AgentCard";
import { AgentConnections } from "./AgentConnections";

interface AgentTeamProps {
  state: PlanRunState;
}

export function AgentTeam({ state }: AgentTeamProps) {
  const isCleanlyApproved =
    state.runStatus === "completed" &&
    state.finalPlan !== null &&
    !state.finalPlan.approvedWithWarnings;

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
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Team Approved Plan</span>
          </div>
        )}
      </div>

      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="flex flex-col items-stretch lg:grid lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-center">
        <AgentCard
          agentId="mastermind"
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
          status={state.agents.devils_advocate.status}
          currentMessage={state.agents.devils_advocate.currentMessage}
          approvedCalmState={isCleanlyApproved}
        />
      </div>
    </section>
  );
}
