"use client";

import { useEffect, useRef } from "react";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

export function ScrollProgressBar() {
  const reduceMotion = useStableReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduceMotion) return;
    const bar = barRef.current;
    if (!bar) return;

    let frame = 0;
    let progress = 0;

    const target = () => {
      const max =
        document.documentElement.scrollHeight - window.innerHeight;
      return max > 0
        ? Math.min(1, Math.max(0, window.scrollY / max))
        : 0;
    };

    const tick = () => {
      const goal = target();
      progress += (goal - progress) * 0.14;
      if (Math.abs(goal - progress) < 0.0008) progress = goal;
      bar.style.transform = `scaleX(${progress})`;
      frame = progress === goal ? 0 : requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;

  return (
    <div
      ref={barRef}
      className="scroll-progress-bar"
      style={{ transform: "scaleX(0)" }}
      aria-hidden
    />
  );
}
