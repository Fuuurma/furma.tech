"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import type Lenis from "lenis";

interface SiteSmoothScrollProps {
  children: ReactNode;
}

/** Lenis inertia scroll — all routes except fullscreen home */
export function SiteSmoothScroll({ children }: SiteSmoothScrollProps) {
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    let frame = 0;
    let cancelled = false;

    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lenis?.destroy();
      lenis = null;
    };

    const start = () => {
      if (query.matches || lenis) return;
      void import("lenis").then(({ default: Lenis }) => {
        if (cancelled || query.matches || lenis) return;
        lenis = new Lenis({
          lerp: 0.085,
          smoothWheel: true,
          wheelMultiplier: 0.9,
          touchMultiplier: 1.4,
        });
        const raf = (time: number) => {
          if (!lenis) return;
          lenis.raf(time);
          frame = requestAnimationFrame(raf);
        };
        frame = requestAnimationFrame(raf);
      });
    };

    const onChange = () => {
      if (query.matches) stop();
      else start();
    };

    start();
    query.addEventListener("change", onChange);
    return () => {
      cancelled = true;
      query.removeEventListener("change", onChange);
      stop();
    };
  }, []);

  return <>{children}</>;
}
