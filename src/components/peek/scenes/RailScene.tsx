"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { MADRID, RAIL_NETWORK, RAIL_ROUTES } from "@/components/peek/rail";
import { useRun } from "@/components/peek/use-run";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

type Phase = "idle" | "moving" | "stopped" | "late" | "arrived";

const SAY: Record<Phase, string> = {
  idle: "Pick a city. Good luck.",
  moving: "On time. So far.",
  stopped: "Stopped. No reason given.",
  late: "Moving again. Late.",
  arrived: "Arrived. Eventually.",
};

const HALT = 0.58;
const FIRST = 2000;
const WAIT = 1900;
const LAST = 2400;

export function RailScene() {
  const still = useStableReducedMotion();
  const track = useRef<SVGPathElement>(null);
  const train = useRef<SVGCircleElement>(null);
  const [city, setCity] = useState<number | null>(null);
  const [trip, setTrip] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const route = city === null ? null : RAIL_ROUTES[city];

  const leave = (index: number) => {
    setCity(index);
    setPhase(still ? "arrived" : "moving");
    setTrip((current) => current + 1);
  };
  const stop = useRun([[2300, () => leave(0)]], !still);

  useEffect(() => {
    const path = track.current;
    const dot = train.current;
    if (!path || !dot || trip === 0) return;
    const length = path.getTotalLength();
    const place = (share: number) => {
      const point = path.getPointAtLength(length * share);
      dot.setAttribute("cx", String(point.x));
      dot.setAttribute("cy", String(point.y));
      path.style.strokeDasharray = `${length * share} ${length}`;
    };
    if (still) {
      place(1);
      return;
    }
    const start = performance.now();
    let frame = 0;
    let shown: Phase = "moving";
    const tick = (now: number) => {
      const t = now - start;
      const next: Phase =
        t < FIRST ? "moving" : t < FIRST + WAIT ? "stopped" : t < FIRST + WAIT + LAST ? "late" : "arrived";
      if (next !== shown) {
        shown = next;
        setPhase(next);
      }
      if (next === "moving") place(HALT * (1 - (1 - t / FIRST) ** 2));
      else if (next === "stopped") place(HALT);
      else {
        const rest = Math.min(1, (t - FIRST - WAIT) / LAST);
        place(HALT + (1 - HALT) * rest * rest * (3 - 2 * rest));
      }
      if (next !== "arrived") frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [trip, still]);

  return (
    <div className="rail">
      <svg viewBox="0 0 1000 800" className="rail__map" role="img" aria-label="Map of the Spanish rail network">
        <motion.path
          className="rail__net"
          d={RAIL_NETWORK}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.4 }}
        />
        {route ? <path key={route.city} ref={track} className="rail__route" d={route.path} /> : null}
        {RAIL_ROUTES.map((stop_, index) => (
          <circle key={stop_.city} className="rail__stop" data-on={index === city || undefined} cx={stop_.end[0]} cy={stop_.end[1]} r="7" />
        ))}
        <circle className="rail__stop" data-on cx={MADRID[0]} cy={MADRID[1]} r="9" />
        <circle ref={train} className="rail__train" data-phase={phase} cx={MADRID[0]} cy={MADRID[1]} r="13" />
      </svg>
      <div className="rail__board">
        <p className="rail__say" aria-live="polite">
          <motion.span key={phase} initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ duration: 0.32 }}>
            {SAY[phase]}
          </motion.span>
        </p>
        <div className="rail__cities" role="group" aria-label="Madrid to">
          {RAIL_ROUTES.map((item, index) => (
            <button
              key={item.city}
              type="button"
              aria-pressed={index === city}
              onClick={() => {
                stop();
                leave(index);
              }}
            >
              {item.city}
            </button>
          ))}
        </div>
        <p className="peek-note">A joke on the real map. Track data: Adif.</p>
      </div>
    </div>
  );
}
