"use client";

import type { ReactNode } from "react";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { motionDuration } from "@/lib/motion";
import { EASE_OUT_EXPO_CSS } from "@/lib/spring-motion";

interface SlideRevealProps {
  isActive: boolean;
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  /** Reserve this block out of the background plate's ink. */
  reserve?: boolean;
}

/** One-shot enter when a fullscreen section becomes active */
export function SlideReveal({
  isActive,
  children,
  className,
  delay = 0,
  y = 24,
  reserve = false,
}: SlideRevealProps) {
  const reduceMotion = useStableReducedMotion();
  const visible = reduceMotion || isActive;
  const transitionDelay = isActive ? delay : 0;
  const timing = `${motionDuration.slow}s ${EASE_OUT_EXPO_CSS} ${transitionDelay}s`;

  return (
    <div
      className={className}
      data-screen-reserve={reserve || undefined}
      data-reveal-state={visible ? "visible" : "hidden"}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translate3d(0, 0, 0)" : `translate3d(0, ${y}px, 0)`,
        filter: visible ? "blur(0px)" : "blur(4px)",
        transition: reduceMotion
          ? "none"
          : `opacity ${timing}, transform ${timing}, filter ${timing}`,
      }}
    >
      {children}
    </div>
  );
}
