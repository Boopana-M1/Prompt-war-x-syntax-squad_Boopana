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
import { motion, useReducedMotion } from "motion/react";
import type { AgentStatus } from "@/hooks/usePlanRun";
import type { AgentId } from "@/lib/events";
import {
  activeGlowVariants,
  floatingIconVariants,
  getCardEntranceVariants,
  getCardStateVariants,
  singleRejectionHaloVariants,
  toCardMotionState,
} from "./motionVariants";

interface AgentMeta {
  title: string;
  description: string;
  Icon: typeof BrainCircuit;
  accentBorder: string;
  glowRing: string;
  iconBg: string;
  iconColor: string;
}

export const AGENT_META: Record<AgentId, AgentMeta> = {
  mastermind: {
    title: "Mastermind",
    description: "Breaks the request into steps and assigns them",
    Icon: BrainCircuit,
    accentBorder: "border-indigo-400 dark:border-indigo-500",
    glowRing:
      "ring-2 ring-indigo-400/45 dark:ring-indigo-400/35",
    iconBg: "bg-indigo-100 dark:bg-indigo-950/70",
    iconColor: "text-indigo-600 dark:text-indigo-400",
  },
  workhorse: {
    title: "Workhorse",
    description: "Completes each step",
    Icon: Workflow,
    accentBorder: "border-emerald-400 dark:border-emerald-500",
    glowRing:
      "ring-2 ring-emerald-400/45 dark:ring-emerald-400/35",
    iconBg: "bg-emerald-100 dark:bg-emerald-950/70",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  devils_advocate: {
    title: "Devil's Advocate",
    description: "Checks for mistakes and risks, and sends work back to be fixed",
    Icon: ShieldCheck,
    accentBorder: "border-rose-400 dark:border-rose-500",
    glowRing:
      "ring-2 ring-rose-400/45 dark:ring-rose-400/35",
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
  index: number;
  status: AgentStatus;
  currentMessage: string;
  approvedCalmState?: boolean;
  rejectionKey?: number;
}

export function AgentCard({
  agentId,
  index,
  status,
  currentMessage,
  approvedCalmState = false,
  rejectionKey = 0,
}: AgentCardProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const meta = AGENT_META[agentId];
  const badge = getStatusBadge(status);
  const AgentIcon = meta.Icon;
  const BadgeIcon = badge.Icon;

  const motionState = toCardMotionState(status);
  const entranceVariants = getCardEntranceVariants(reducedMotion);
  const stateVariants = getCardStateVariants(reducedMotion);

  const cardSurface = approvedCalmState
    ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20"
    : status === "active"
      ? `${meta.accentBorder} bg-white shadow-md dark:bg-slate-900`
      : status === "waiting"
        ? "border-slate-200 bg-white/80 saturate-75 dark:border-slate-800 dark:bg-slate-900/70"
        : status === "rejected-warning"
          ? "border-rose-300 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20"
          : status === "error"
            ? "border-red-300 bg-red-50/40 dark:border-red-800 dark:bg-red-950/20"
            : "border-emerald-200 bg-white dark:border-emerald-900/60 dark:bg-slate-900";

  return (
    <motion.div
      custom={index}
      variants={entranceVariants}
      initial="hidden"
      animate="visible"
      className="h-full"
    >
      <motion.article
        variants={stateVariants}
        animate={motionState}
        className={`relative flex h-full flex-col justify-between rounded-2xl border p-5 shadow-xs transition-colors duration-300 ${cardSurface}`}
      >
        {/* Soft active border glow (opacity-only pulse, disabled when reduced motion is preferred) */}
        {status === "active" && (
          <motion.div
            aria-hidden="true"
            variants={activeGlowVariants}
            initial="idle"
            animate={reducedMotion ? { opacity: 0.55 } : "active"}
            className={`pointer-events-none absolute inset-0 rounded-2xl ${meta.glowRing}`}
          />
        )}

        {/* Brief single red pulse halo when Devil's Advocate rejects */}
        {status === "rejected-warning" && !reducedMotion && rejectionKey > 0 && (
          <motion.div
            key={`reject-halo-${rejectionKey}`}
            aria-hidden="true"
            variants={singleRejectionHaloVariants}
            initial="initial"
            animate="animate"
            className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-rose-500/60"
          />
        )}

        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <motion.div
                variants={floatingIconVariants}
                animate={
                  status === "active" && !reducedMotion ? "active" : "idle"
                }
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
                  approvedCalmState
                    ? "bg-emerald-100 dark:bg-emerald-950/70"
                    : meta.iconBg
                }`}
              >
                <AgentIcon
                  className={`h-5 w-5 transition-colors duration-300 ${
                    approvedCalmState
                      ? "text-emerald-600 dark:text-emerald-400"
                      : meta.iconColor
                  }`}
                  aria-hidden="true"
                />
              </motion.div>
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
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-200 ${badge.classes}`}
            >
              <BadgeIcon
                className={`h-3.5 w-3.5 ${
                  status === "active" && !reducedMotion ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              />
              <span>{badge.label}</span>
            </span>
          </div>
        </div>

        <p className="relative mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/80 dark:text-slate-300">
          {currentMessage}
        </p>
      </motion.article>
    </motion.div>
  );
}
