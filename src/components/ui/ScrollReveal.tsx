"use client";

import { revealShown, useInView } from "@/hooks/useScroll";
import { isValidElement, ReactNode, RefObject } from "react";

const DIRECTION_CLASSES = {
  up: "reveal-up",
  down: "reveal-down",
  left: "reveal-left",
  right: "reveal-right",
  none: "reveal-fade",
} as const;

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  direction?: "up" | "down" | "left" | "right" | "none";
}

export function ScrollReveal({ children, delay = 0, className = "", direction = "up" }: ScrollRevealProps) {
  const [ref, reveal] = useInView(0.1);
  const shown = revealShown(reveal);

  return (
    <div
      ref={ref as RefObject<HTMLDivElement>}
      className={`${DIRECTION_CLASSES[direction]} ${shown ? "visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

interface StaggerChildrenProps {
  children: ReactNode;
  staggerDelay?: number;
  className?: string;
  direction?: "up" | "down" | "left" | "right" | "none";
}

export function StaggerChildren({ children, staggerDelay = 100, className = "", direction = "up" }: StaggerChildrenProps) {
  const [ref, reveal] = useInView(0.1);
  const shown = revealShown(reveal);

  let anonymousIndex = 0;

  return (
    <div ref={ref as RefObject<HTMLDivElement>} className={className}>
      {Array.isArray(children) ? (
        children.map((child, index) => {
          const key =
            isValidElement(child) && child.key != null
              ? child.key
              : `anonymous-${anonymousIndex++}`;
          return (
            <div
              key={key}
              className={`${DIRECTION_CLASSES[direction]} ${shown ? "visible" : ""}`}
              style={{ transitionDelay: `${index * staggerDelay}ms` }}
            >
              {child}
            </div>
          );
        })
      ) : (
        <div className={`${DIRECTION_CLASSES[direction]} ${shown ? "visible" : ""}`}>{children}</div>
      )}
    </div>
  );
}
