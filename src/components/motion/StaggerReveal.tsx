"use client";

import type { ReactNode } from "react";
import { Children, isValidElement } from "react";
import { motion } from "framer-motion";
import { revealShown, useInView } from "@/hooks/useScroll";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { EASE_OUT_EXPO, motionStagger } from "@/lib/motion";
import { cn } from "@/lib/utils";

const containerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: motionStagger.base,
      delayChildren: 0.06,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18, filter: "blur(4px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.55, ease: EASE_OUT_EXPO },
  },
};

interface StaggerRevealProps {
  children: ReactNode;
  className?: string;
}

export function StaggerReveal({ children, className }: StaggerRevealProps) {
  const [ref, reveal] = useInView(0.08);
  const reduceMotion = useStableReducedMotion();
  const shown = revealShown(reveal);

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  let anonymousIndex = 0;

  return (
    <motion.div
      ref={ref}
      className={cn("stagger-reveal", className)}
      variants={containerVariants}
      initial={shown ? "show" : "hidden"}
      animate={shown ? "show" : "hidden"}
    >
      {Children.map(children, (child) => {
        const key =
          isValidElement(child) && child.key != null
            ? child.key
            : `anonymous-${anonymousIndex++}`;
        return (
          <motion.div key={key} variants={itemVariants}>
            {child}
          </motion.div>
        );
      })}
    </motion.div>
  );
}
