"use client";

import { Activity } from "lucide-react";
import type { ActivityFeedItem, RunStatus } from "@/hooks/usePlanRun";
import type { AgentId } from "@/lib/events";

const AGENT_TAG_STYLES: Record<AgentId | "system", { label: string; classes: string }> = {
  mastermind: {
    label: "Mastermind",
    classes:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300",
  },
  workhorse: {
    label: "Workhorse",
    classes:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
  devils_advocate: {
    label: "Devil's Advocate",
    classes: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300",
  },
  system: {
    label: "Orchestrator",
    classes:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

interface ActivityFeedProps {
  items: ActivityFeedItem[];
  runStatus: RunStatus;
}

export function ActivityFeed({ items, runStatus }: ActivityFeedProps) {
  return (
    <section
      aria-labelledby="activity-feed-heading"
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity
            className="h-5 w-5 text-slate-600 dark:text-slate-400"
            aria-hidden="true"
          />
          <h2
            id="activity-feed-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Live Activity
          </h2>
        </div>
        {items.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {items.length} event{items.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {runStatus === "running"
            ? "Connecting to the orchestrator stream..."
            : "Submit the event form above to watch each agent step appear here in real time."}
        </div>
      ) : (
        <ul className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {items.map((item) => {
            const tag = AGENT_TAG_STYLES[item.agent ?? "system"];
            return (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${tag.classes}`}
                    >
                      {tag.label}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {item.type}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {item.message}
                  </p>
                </div>
                <time
                  dateTime={item.timestamp}
                  className="shrink-0 font-mono text-[11px] text-slate-400 dark:text-slate-500"
                >
                  {formatTime(item.timestamp)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
