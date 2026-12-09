import type { Variants } from "motion/react";
import type { AgentStatus } from "@/hooks/usePlanRun";

export type CardMotionState =
  | "waiting"
  | "active"
  | "completed"
  | "rejected"
  | "error";

export function toCardMotionState(status: AgentStatus): CardMotionState {
  if (status === "rejected-warning") return "rejected";
  return status;
}

/**
 * Shared state variants for the three agent cards.
 * Uses only opacity and transform so GPU compositing stays smooth.
 */
export function getCardStateVariants(reducedMotion: boolean): Variants {
  return {
    waiting: {
      opacity: 0.72,
      scale: 1,
      y: 0,
      transition: { duration: 0.25, ease: "easeOut" },
    },
    active: {
      opacity: 1,
      scale: reducedMotion ? 1 : 1.01,
      y: 0,
      transition: { duration: 0.3, ease: "easeOut" },
    },
    completed: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration: 0.3, ease: "easeOut" },
    },
    rejected: {
      opacity: 1,
      scale: reducedMotion ? 1 : [1, 1.025, 1],
      y: 0,
      transition: {
        duration: reducedMotion ? 0.2 : 0.55,
        ease: "easeInOut",
      },
    },
    error: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration: 0.25, ease: "easeOut" },
    },
  };
}

export function getCardEntranceVariants(reducedMotion: boolean): Variants {
  return {
    hidden: {
      opacity: 0,
      y: reducedMotion ? 0 : 14,
    },
    visible: (index: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedMotion ? 0.2 : 0.45,
        delay: reducedMotion ? 0 : index * 0.09,
        ease: [0.22, 1, 0.36, 1],
      },
    }),
  };
}

export const floatingIconVariants: Variants = {
  idle: { y: 0 },
  active: {
    y: [0, -3.5, 0],
    transition: {
      duration: 2.8,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

export const activeGlowVariants: Variants = {
  idle: { opacity: 0 },
  active: {
    opacity: [0.35, 0.75, 0.35],
    transition: {
      duration: 2.4,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

export const singleRejectionHaloVariants: Variants = {
  initial: { opacity: 0.75, scale: 0.98 },
  animate: {
    opacity: 0,
    scale: 1.04,
    transition: { duration: 0.85, ease: "easeOut" },
  },
};

export const approvalRingVariants: Variants = {
  initial: { opacity: 0.85, scale: 0.7 },
  animate: {
    opacity: 0,
    scale: 1.8,
    transition: { duration: 0.95, ease: "easeOut" },
  },
};

export function getReviewItemVariants(reducedMotion: boolean): Variants {
  return {
    hidden: {
      opacity: 0,
      y: reducedMotion ? 0 : 10,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedMotion ? 0.15 : 0.35,
        ease: "easeOut",
      },
    },
  };
}

export function getPlanRevealContainerVariants(reducedMotion: boolean): Variants {
  return {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: reducedMotion ? 0 : 0.1,
        delayChildren: reducedMotion ? 0 : 0.08,
      },
    },
  };
}

export function getPlanRevealItemVariants(reducedMotion: boolean): Variants {
  return {
    hidden: {
      opacity: 0,
      y: reducedMotion ? 0 : 12,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedMotion ? 0.15 : 0.4,
        ease: [0.22, 1, 0.36, 1],
      },
    },
  };
}
