"use client";

import { useEffect, useRef } from "react";

type Step = readonly [delay: number, run: () => void];

export function useRun(steps: readonly Step[], active: boolean) {
  const latest = useRef(steps);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    latest.current = steps;
  });

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const started = latest.current.map(([delay], index) =>
      window.setTimeout(() => latest.current[index]?.[1](), delay),
    );
    timers.current = started;
    return () => started.forEach((id) => window.clearTimeout(id));
  }, [active]);

  return () => timers.current.forEach((id) => window.clearTimeout(id));
}
