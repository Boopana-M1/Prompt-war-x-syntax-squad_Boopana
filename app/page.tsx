"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { MotionConfig } from "motion/react";
import { ActivityFeed } from "@/components/ActivityFeed";
import { AgentTeam } from "@/components/AgentTeam";
import { EventForm } from "@/components/EventForm";
import { FinalPlanView } from "@/components/FinalPlan";
import { ReviewPanel } from "@/components/ReviewPanel";
import { ThemeToggle } from "@/components/ThemeToggle";
import { usePlanRun } from "@/hooks/usePlanRun";

export default function HomePage() {
  const { state, startPlan, reset } = usePlanRun();
  const isRunning = state.runStatus === "running";

  function handleRetry() {
    if (state.lastInput) {
      void startPlan(state.lastInput);
    } else {
      reset();
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              Agent Trio – AI Event Planner
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Mastermind plans, Workhorse builds, and Devil&apos;s Advocate stress-tests your event.
            </p>
          </div>
          <ThemeToggle />
        </header>

        <EventForm disabled={isRunning} onSubmit={startPlan} />

        {state.runStatus === "error" && state.error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Planning interrupted
                  {state.error.agent ? ` (${state.error.agent})` : ""}
                </p>
                <p className="mt-0.5 text-xs opacity-90">{state.error.message}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-700 dark:bg-red-900/50 dark:text-red-100 dark:hover:bg-red-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        <AgentTeam state={state} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ActivityFeed items={state.activityLog} runStatus={state.runStatus} />
          <ReviewPanel rounds={state.reviewRounds} runStatus={state.runStatus} />
        </div>

        <FinalPlanView plan={state.finalPlan} runStatus={state.runStatus} />
      </main>
    </MotionConfig>
  );
}
