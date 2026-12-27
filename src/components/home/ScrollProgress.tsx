"use client";

import { useEffect, useRef } from "react";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { stepSpring, type SpringState } from "@/lib/spring-motion";

interface ScrollProgressProps {
  activeIndex: number;
  total: number;
}

const PROGRESS_SPRING = {
  stiffness: 90,
  damping: 22,
  mass: 1,
  restDelta: 0.001,
  restSpeed: 0.001,
} as const;

export function ScrollProgress({ activeIndex, total }: ScrollProgressProps) {
  const reduceMotion = useStableReducedMotion();
  const progress = total <= 1 ? 0 : activeIndex / (total - 1);
  const barRef = useRef<HTMLDivElement>(null);
  const springRef = useRef<SpringState>({ value: progress, velocity: 0 });
  const targetRef = useRef(progress);

  useEffect(() => {
    targetRef.current = progress;
    if (reduceMotion) return;
    const bar = barRef.current;
    if (!bar) return;

    let rafId: number | null = null;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const result = stepSpring(
        springRef.current,
        targetRef.current,
        PROGRESS_SPRING,
        dt,
      );
      springRef.current = result.state;
      bar.style.transform = `scaleY(${result.state.value})`;
      if (!result.settled) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [progress, reduceMotion]);

  if (reduceMotion) {
    return (
      <div
        className="absolute right-0 top-0 bottom-0 z-40 w-px bg-foreground/10 pointer-events-none"
        aria-hidden
      >
        <div
          className="absolute left-0 w-px bg-foreground"
          style={{ height: `${progress * 100}%`, top: 0 }}
        />
      </div>
    );
  }

  return (
    <div
      className="absolute right-0 top-0 bottom-0 z-40 w-px bg-foreground/10 pointer-events-none"
      aria-hidden
    >
      <div
        ref={barRef}
        className="absolute left-0 top-0 w-px bg-foreground origin-top"
        style={{ transform: `scaleY(${progress})`, height: "100%" }}
      />
    </div>
  );
}
