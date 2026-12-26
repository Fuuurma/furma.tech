"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

interface ParallaxFrameProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  enabled?: boolean;
  intensity?: number;
}

export function ParallaxFrame({
  children,
  className,
  innerClassName,
  enabled = true,
  intensity = 1,
}: ParallaxFrameProps) {
  const reduceMotion = useStableReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const active = enabled && !reduceMotion;

  useEffect(() => {
    if (!active && innerRef.current) {
      innerRef.current.style.transform = "";
    }
  }, [active]);

  const handleMove = (clientX: number, clientY: number) => {
    if (!active || !ref.current || !innerRef.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width - 0.5;
    const py = (clientY - rect.top) / rect.height - 0.5;
    innerRef.current.style.transform = `translate3d(${
      px * 14 * intensity
    }px, ${py * 10 * intensity}px, 0)`;
  };

  const reset = () => {
    if (innerRef.current) innerRef.current.style.transform = "";
  };

  return (
    <div
      ref={ref}
      className={cn("parallax-frame", className)}
      onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
      onMouseLeave={reset}
    >
      <div ref={innerRef} className={cn("parallax-frame__inner", innerClassName)}>
        {children}
      </div>
    </div>
  );
}
