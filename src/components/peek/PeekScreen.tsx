"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  getPeekScreenImage,
  type ProductScreen,
} from "@/lib/product-screens";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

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
  const image = getPeekScreenImage(projectId, screen);

  return (
    <section ref={ref} className="peek-real" aria-label="The product today">
      <motion.img
        src={image.src}
        srcSet={image.srcSet}
        sizes={image.sizes}
        alt={screen.alt}
        width={screen.width}
        height={screen.height}
        loading="lazy"
        draggable={false}
        className="peek-real__screen"
        style={still ? undefined : { scale, rotateX, y }}
      />
      <div className="peek-real__state">{children}</div>
    </section>
  );
}
