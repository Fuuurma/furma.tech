"use client";

import { useRef } from "react";
import Link from "next/link";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { ShoreScene, type ShoreView } from "@/components/studio/ShoreScene";
import { SlideReveal } from "@/components/motion/SlideReveal";
import { cn } from "@/lib/utils";

const COMPACT = 760;

const footerView: ShoreView = (width, height, night) => {
  const compact = width <= COMPACT;
  const cell = compact ? (width < 480 ? 3.5 : 4) : 5;
  if (night) {
    const horizon = height * (compact ? 0.735 : 0.72);
    return {
      cell,
      horizon,
      church: compact
        ? { x: width * 0.62, height: Math.min(width * 0.72, height * 0.31) }
        : { x: width * 0.83, height: Math.min(width * 0.36, height * 0.58) },
      body: compact
        ? { x: width * 0.17, y: horizon - height * 0.21, radius: width * 0.075 }
        : { x: width * 0.63, y: horizon - height * 0.47, radius: Math.min(width, height * 1.6) * 0.048 },
      fleet: compact ? 2 : 3,
    };
  }
  const horizon = height * (compact ? 0.67 : 0.6);
  return {
    cell,
    horizon,
    church: compact
      ? { x: width * 0.6, height: Math.min(width * 0.62, height * 0.27) }
      : { x: width * 0.69, height: Math.min(width * 0.34, height * 0.5) },
    body: compact
      ? { x: width * 0.13, y: horizon - height * 0.05, radius: width * 0.085 }
      : { x: width * 0.2, y: horizon - height * 0.055, radius: Math.min(width, height * 1.6) * 0.058 },
    fleet: compact ? 2 : 3,
    roam: compact
      ? { left: -20, top: horizon - height * 0.27, foot: horizon - height * 0.16 }
      : { left: width * 0.56, top: 24, foot: horizon - height * 0.3 },
    beach: {
      kite: compact
        ? { x: width * 0.3, y: horizon - height * 0.17 }
        : { x: width * 0.475, y: horizon - height * 0.13 },
    },
  };
};

export interface StudioWaterFooterProps {
  isActive?: boolean;
  variant?: "panel" | "section";
  className?: string;
}

export function StudioWaterFooter({
  isActive = true,
  variant = "section",
  className,
}: StudioWaterFooterProps) {
  const plateRef = useRef<HTMLElement>(null);

  return (
    <footer
      ref={plateRef}
      className={cn("shore-plate", variant === "panel" && "shore-plate--panel", className)}
    >
      <ShoreScene surfaceRef={plateRef} view={footerView} isActive={isActive} />

      <SlideReveal isActive={isActive} className="shore-plate__words">
        <h2 className="shore-plate__title">
          <span data-screen-reserve="clear">We build software</span>
          <span data-screen-reserve="clear">that works.</span>
        </h2>
        <nav aria-label="Projects" className="shore-plate__links" data-screen-reserve="clear">
          {HOME_PROJECTS.map((project) => (
            <Link key={project.id} href={project.href}>
              {project.name}
            </Link>
          ))}
        </nav>
      </SlideReveal>

      <div className="shore-plate__foot">
        <div data-screen-reserve="clear">
          <a href="mailto:hello@furma.tech">hello@furma.tech</a>
          <a
            href="https://github.com/Fuuurma"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub (opens in a new tab)"
          >
            GitHub
          </a>
          <a
            href="https://twitter.com/fuuurma"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Twitter (opens in a new tab)"
          >
            Twitter
          </a>
        </div>
        <div data-screen-reserve="clear">
          <Link href="/privacy">Privacy</Link>
          <span>© 2027 Furma.tech</span>
        </div>
      </div>
    </footer>
  );
}
