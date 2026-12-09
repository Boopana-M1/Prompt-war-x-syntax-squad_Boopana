"use client";

import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  Workflow,
  XCircle,
} from "lucide-react";
import type { AgentStatus } from "@/hooks/usePlanRun";
import type { AgentId } from "@/lib/events";

interface AgentMeta {
  title: string;
  description: string;
  Icon: typeof BrainCircuit;
  accentBorder: string;
  iconBg: string;
  iconColor: string;
}

export const AGENT_META: Record<AgentId, AgentMeta> = {
  mastermind: {
    title: "Mastermind",
    description: "Breaks the request into steps and assigns them",
    Icon: BrainCircuit,
    accentBorder: "border-indigo-300 dark:border-indigo-700",
    iconBg: "bg-indigo-100 dark:bg-indigo-950/70",
    iconColor: "text-indigo-600 dark:text-indigo-400",
  },
  workhorse: {
    title: "Workhorse",
    description: "Completes each step",
    Icon: Workflow,
    accentBorder: "border-emerald-300 dark:border-emerald-700",
    iconBg: "bg-emerald-100 dark:bg-emerald-950/70",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  devils_advocate: {
    title: "Devil's Advocate",
    description: "Checks for mistakes and risks, and sends work back to be fixed",
    Icon: ShieldCheck,
    accentBorder: "border-rose-300 dark:border-rose-700",
    iconBg: "bg-rose-100 dark:bg-rose-950/70",
    iconColor: "text-rose-600 dark:text-rose-400",
  },
};

function getStatusBadge(status: AgentStatus) {
  switch (status) {
    case "waiting":
      return {
        label: "Waiting",
        Icon: Clock,
        classes:
          "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      };
    case "active":
      return {
        label: "Working",
        Icon: Loader2,
        classes:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
      };
    case "completed":
      return {
        label: "Done",
        Icon: CheckCircle2,
        classes:
          "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
      };
    case "rejected-warning":
      return {
        label: "Needs fixes",
        Icon: AlertTriangle,
        classes:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      };
    case "error":
      return {
        label: "Error",
        Icon: XCircle,
        classes:
          "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
      };
  }
}

interface AgentCardProps {
  agentId: AgentId;
  status: AgentStatus;
  currentMessage: string;
  approvedCalmState?: boolean;
}

export function AgentCard({
  agentId,
  status,
  currentMessage,
  approvedCalmState = false,
}: AgentCardProps) {
  const meta = AGENT_META[agentId];
  const badge = getStatusBadge(status);
  const AgentIcon = meta.Icon;
  const BadgeIcon = badge.Icon;

  const cardSurface = approvedCalmState
    ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20"
    : status === "active"
      ? `${meta.accentBorder} bg-white shadow-md dark:bg-slate-900`
      : status === "waiting"
        ? "border-slate-200 bg-white/80 opacity-80 dark:border-slate-800 dark:bg-slate-900/70"
        : status === "rejected-warning"
          ? "border-rose-300 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20"
          : status === "error"
            ? "border-red-300 bg-red-50/40 dark:border-red-800 dark:bg-red-950/20"
            : "border-emerald-200 bg-white dark:border-emerald-900/60 dark:bg-slate-900";

  return (
    <article
      className={`flex h-full flex-col justify-between rounded-2xl border p-5 shadow-xs transition-colors duration-200 ${cardSurface}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
            >
              <AgentIcon className={`h-5 w-5 ${meta.iconColor}`} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {meta.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {meta.description}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${badge.classes}`}
          >
            <BadgeIcon
              className={`h-3.5 w-3.5 ${status === "active" ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{badge.label}</span>
          </span>
        </div>
      </div>

      <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/80 dark:text-slate-300">
        {currentMessage}
      </p>
    </article>
  );
}
