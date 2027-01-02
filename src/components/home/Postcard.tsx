"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "@/components/ThemeProvider";

const LiquidAscii = dynamic(
  () => import("@/components/liquid-ascii-tw").then((mod) => mod.LiquidAscii),
  { ssr: false },
);

const loadPicture = () => import("@/components/liquid-ascii-tw");

const WAVES = [0, 1, 2, 3, 4];

function wavePath(row: number): string {
  const y = 34 + row * 13;
  return `M104 ${y} q 12 -9 24 0 t 24 0 t 24 0 t 24 0 t 24 0`;
}

function Postmark() {
  const today = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return (
    <svg className="postcard__mark" viewBox="0 0 230 120">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.6" strokeDasharray="0 4.4">
        <circle cx="60" cy="60" r="50" />
        <circle cx="60" cy="60" r="33" />
        {WAVES.map((row) => (
          <path key={row} d={wavePath(row)} />
        ))}
      </g>
      <path id="postmark-ring" d="M60 60 m -38 0 a 38 38 0 0 1 76 0" fill="none" />
      <text className="postcard__mark-ring" fontSize="9">
        <textPath href="#postmark-ring" startOffset="50%" textAnchor="middle">
          FURMA.TECH
        </textPath>
      </text>
      <text x="60" y="63" textAnchor="middle" className="postcard__mark-date" fontSize="8">
        {today}
      </text>
    </svg>
  );
}

export function PostcardStamp({ posted }: { posted: boolean }) {
  useEffect(() => {
    if (posted) void loadPicture().catch(() => {});
  }, [posted]);

  return (
    <div className="postcard__postage" aria-hidden="true">
      <div className="postcard__stamp">
        <div className="postcard__stand" data-ink-stand />
      </div>
      {posted ? <Postmark /> : null}
    </div>
  );
}

export function PostcardPicture() {
  const plateRef = useRef<HTMLDivElement>(null);
  const seaRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  return (
    <div ref={plateRef} className="postcard__picture studio-plate" aria-hidden="true">
      <LiquidAscii
        key={theme}
        surfaceRef={plateRef}
        zoneRef={seaRef}
        sun={{ x: 0.3, radius: 0.1, rise: 0.5 }}
        sunHalo={theme === "light" ? 0.16 : 0.42}
        sunHaze={theme === "light" ? 0.03 : 0.26}
        moon={{ x: 0.24, radius: 0.07, rise: 2 }}
        skyline={{ x: 0.66, height: 0.66 }}
        color="var(--plate-water)"
        skyInk="var(--plate-ink)"
        backgroundColor="var(--plate-paper)"
        fontFamily="var(--font-mono)"
        characters=" .:-=+*#%@"
        speed={0.9}
        cellSize={9}
        autoWave
        maxFPS={30}
        damping={0.7}
      />
      <div ref={seaRef} className="postcard__sea" />
    </div>
  );
}
