"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { BOARDS, CAPTURED_ON } from "@/components/peek/benxer-boards";
import { useRun } from "@/components/peek/use-run";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

const GLIDE = { type: "spring", stiffness: 190, damping: 26 } as const;
const AUTO_PICKS = [1, 3] as const;

export function WeighScene() {
  const still = useStableReducedMotion();
  const [choice, setChoice] = useState<number | null>(null);
  const [auto, setAuto] = useState(0);
  const picked = choice ?? (still ? AUTO_PICKS[AUTO_PICKS.length - 1] : auto);
  const stop = useRun(
    AUTO_PICKS.map(
      (pick, index) =>
        [1900 + index * 1800, () => setAuto(pick)] as const,
    ),
    !still,
  );
  const board = BOARDS[picked];

  return (
    <div className="weigh">
      <div className="weigh__needs" role="group" aria-label="What matters to you">
        {BOARDS.map((option, index) => (
          <button
            key={option.id}
            type="button"
            className="weigh__need"
            aria-pressed={index === picked}
            onClick={() => {
              stop();
              setChoice(index);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ol className="weigh__board" aria-label={`${board.label}: ${board.measure}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          {board.rows.map(([model, lab, value, bar], index) => (
            <motion.li
              key={model}
              layout="position"
              className={cn("weigh__row", index === 0 && "weigh__row--first")}
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={GLIDE}
            >
              <motion.span
                aria-hidden
                className="weigh__bar"
                initial={{ width: "0%" }}
                animate={{ width: `${bar}%` }}
                transition={GLIDE}
              />
              <span className="weigh__lab">
                <Image unoptimized src={`/peek/labs/${lab}.svg`} alt="" width={20} height={20} />
              </span>
              <span className="weigh__name">{model}</span>
              <span className="weigh__value">{value}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <p className="peek-note">
        {board.measure}. Published results in Benxer, {CAPTURED_ON}.
      </p>
    </div>
  );
}
