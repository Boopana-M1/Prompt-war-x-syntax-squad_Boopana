"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import type { ActiveHandoff } from "@/hooks/usePlanRun";
import type { AgentId } from "@/lib/events";

interface AgentConnectionsProps {
  from: AgentId;
  to: AgentId;
  activeHandoff: ActiveHandoff | null;
}

export function AgentConnections({
  from,
  to,
  activeHandoff,
}: AgentConnectionsProps) {
  const isForward =
    activeHandoff !== null &&
    activeHandoff.from === from &&
    activeHandoff.to === to;
  const isReverse =
    activeHandoff !== null &&
    activeHandoff.from === to &&
    activeHandoff.to === from;

  const isHighlighted = isForward || isReverse;
  const strokeColor = isReverse
    ? "border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
    : isForward
      ? "border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
      : "border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500";

  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center py-1 lg:px-1 lg:py-0"
    >
      {/* Vertical connector on mobile/tablet */}
      <div className="flex flex-col items-center lg:hidden">
        <div
          className={`h-4 w-0.5 ${
            isReverse
              ? "bg-rose-400 dark:bg-rose-600"
              : isForward
                ? "bg-blue-400 dark:bg-blue-600"
                : "bg-slate-200 dark:bg-slate-800"
          }`}
        />
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border ${strokeColor}`}
        >
          {isReverse ? (
            <ArrowUp className="h-3.5 w-3.5" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" />
          )}
        </span>
        <div
          className={`h-4 w-0.5 ${
            isReverse
              ? "bg-rose-400 dark:bg-rose-600"
              : isForward
                ? "bg-blue-400 dark:bg-blue-600"
                : "bg-slate-200 dark:bg-slate-800"
          }`}
        />
      </div>

      {/* Horizontal connector on desktop */}
      <div className="hidden items-center lg:flex">
        <div
          className={`h-0.5 w-4 ${
            isReverse
              ? "bg-rose-400 dark:bg-rose-600"
              : isForward
                ? "bg-blue-400 dark:bg-blue-600"
                : "bg-slate-200 dark:bg-slate-800"
          }`}
        />
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
            isHighlighted ? "shadow-xs" : ""
          } ${strokeColor}`}
        >
          {isReverse ? (
            <ArrowLeft className="h-3.5 w-3.5" />
          ) : (
            <ArrowRight className="h-3.5 w-3.5" />
          )}
        </span>
        <div
          className={`h-0.5 w-4 ${
            isReverse
              ? "bg-rose-400 dark:bg-rose-600"
              : isForward
                ? "bg-blue-400 dark:bg-blue-600"
                : "bg-slate-200 dark:bg-slate-800"
          }`}
        />
      </div>
    </div>
  );
}
