"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import type { ShoreView } from "@/components/studio/ShoreScene";

const ShoreScene = dynamic(
  () => import("@/components/studio/ShoreScene").then((mod) => mod.ShoreScene),
  { ssr: false },
);

const loadPicture = () => import("@/components/studio/ShoreScene");

const postcardView: ShoreView = (width, height, night) => ({
  cell: 4,
  horizon: height * 0.76,
  church: { x: width * (night ? 0.74 : 0.62), height: height * 0.66 },
  body: { x: width * 0.24, y: height * (night ? 0.26 : 0.52), radius: height * 0.1 },
  fleet: 1,
});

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

export function preloadPostcard() {
  void loadPicture().catch(() => {});
}

function PostcardPicture() {
  const plateRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={plateRef} className="postcard__picture">
      <ShoreScene surfaceRef={plateRef} view={postcardView} interactive={false} />
    </div>
  );
}

export function Postcard() {
  return (
    <div className="letter-stage__stand postcard-rest" aria-hidden="true">
      <div className="postcard">
        <PostcardPicture />
        <Postmark />
      </div>
    </div>
  );
}
