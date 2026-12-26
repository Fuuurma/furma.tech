"use client";

import type { ReactNode } from "react";
import { Children, isValidElement } from "react";
import { revealShown, useInView } from "@/hooks/useScroll";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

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
    <div
      ref={ref}
      className={cn(
        "stagger-reveal",
        !shown && "stagger-reveal--hidden",
        className,
      )}
    >
      {Children.map(children, (child, index) => {
        const key =
          isValidElement(child) && child.key != null
            ? child.key
            : `anonymous-${anonymousIndex++}`;
        return (
          <div
            key={key}
            className="stagger-reveal__item"
            style={{ transitionDelay: `${60 + index * 80}ms` }}
          >
            {child}
          </div>
        );
      })}
    </div>
  );
}
