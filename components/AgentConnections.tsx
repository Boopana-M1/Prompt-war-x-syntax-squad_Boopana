"use client";

import { motion, useReducedMotion } from "motion/react";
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
  const reducedMotion = Boolean(useReducedMotion());

  const isForward =
    activeHandoff !== null &&
    activeHandoff.from === from &&
    activeHandoff.to === to;
  const isReverse =
    activeHandoff !== null &&
    activeHandoff.from === to &&
    activeHandoff.to === from;

  const isActive = isForward || isReverse;
  const pulseKey = activeHandoff ? `${activeHandoff.id}-${from}-${to}` : "idle";

  const activeStroke = isReverse
    ? "#f43f5e"
    : isForward
      ? "#3b82f6"
      : "#cbd5e1";

  const desktopPath = isReverse ? "M 54 12 L 6 12" : "M 6 12 L 54 12";
  const mobilePath = isReverse ? "M 12 42 L 12 6" : "M 12 6 L 12 42";

  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center py-1 lg:px-1 lg:py-0"
    >
      {/* Vertical SVG connector on mobile/tablet */}
      <svg
        width="24"
        height="48"
        viewBox="0 0 24 48"
        fill="none"
        className="block lg:hidden"
      >
        <path
          d="M 12 6 L 12 42"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="text-slate-200 dark:text-slate-800"
        />
        {isActive && (
          <motion.path
            key={`m-path-${pulseKey}`}
            d={mobilePath}
            stroke={activeStroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reducedMotion ? 0.15 : 0.65, ease: "easeInOut" }}
          />
        )}
        {isActive && !reducedMotion && (
          <motion.circle
            key={`m-dot-${pulseKey}`}
            cx="12"
            r="4"
            fill={activeStroke}
            initial={{ cy: isReverse ? 42 : 6, opacity: 0 }}
            animate={{
              cy: isReverse ? [42, 6] : [6, 42],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        )}
        <path
          d={isReverse ? "M 8 11 L 12 6 L 16 11" : "M 8 37 L 12 42 L 16 37"}
          stroke={isActive ? activeStroke : "currentColor"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={isActive ? "" : "text-slate-300 dark:text-slate-700"}
        />
      </svg>

      {/* Horizontal SVG connector on desktop */}
      <svg
        width="60"
        height="24"
        viewBox="0 0 60 24"
        fill="none"
        className="hidden lg:block"
      >
        <path
          d="M 6 12 L 54 12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="text-slate-200 dark:text-slate-800"
        />
        {isActive && (
          <motion.path
            key={`d-path-${pulseKey}`}
            d={desktopPath}
            stroke={activeStroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reducedMotion ? 0.15 : 0.65, ease: "easeInOut" }}
          />
        )}
        {isActive && !reducedMotion && (
          <motion.circle
            key={`d-dot-${pulseKey}`}
            cy="12"
            r="4"
            fill={activeStroke}
            initial={{ cx: isReverse ? 54 : 6, opacity: 0 }}
            animate={{
              cx: isReverse ? [54, 6] : [6, 54],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        )}
        <path
          d={isReverse ? "M 11 8 L 6 12 L 11 16" : "M 49 8 L 54 12 L 49 16"}
          stroke={isActive ? activeStroke : "currentColor"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={isActive ? "" : "text-slate-300 dark:text-slate-700"}
        />
      </svg>
    </div>
  );
}
