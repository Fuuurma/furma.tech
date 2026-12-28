"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import type { ProductScreen } from "@/lib/product-screens";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const SHARP = new Set([
  "tic-tac-toe",
  "gambit-deck",
  "burned",
  "benxer",
  "triail",
  "qart",
  "bloxs",
  "putarenfe",
]);

export function PeekScreen({
  projectId,
  screen,
  children,
}: {
  projectId: string;
  screen: ProductScreen;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const still = useStableReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [0.72, 1]);
  const rotateX = useTransform(scrollYProgress, [0, 1], [32, 0]);
  const y = useTransform(scrollYProgress, [0, 1], [90, 0]);

  return (
    <section ref={ref} className="peek-real" aria-label="The product today">
      <motion.img
        src={
          SHARP.has(projectId) ? `/peek/${projectId}-screen.webp` : screen.src
        }
        alt={screen.alt}
        width={screen.width}
        height={screen.height}
        loading="lazy"
        className="peek-real__screen"
        style={still ? undefined : { scale, rotateX, y }}
      />
      <div className="peek-real__state">{children}</div>
    </section>
  );
}
