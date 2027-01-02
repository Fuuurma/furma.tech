"use client";

import { useState, type PointerEvent } from "react";
import { motion } from "framer-motion";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const PICTURES = [
  { id: "fuji", title: "South Wind, Clear Sky", artist: "Hokusai" },
  { id: "shower", title: "Sudden Shower over Shin-Ōhashi Bridge", artist: "Hiroshige" },
  { id: "adeline", title: "Adeline Ravoux", artist: "Van Gogh" },
] as const;

type PictureId = (typeof PICTURES)[number]["id"];

export function PaintScene() {
  const still = useStableReducedMotion();
  const [layers, setLayers] = useState<readonly PictureId[]>([PICTURES[0].id]);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const current =
    PICTURES.find((picture) => picture.id === layers.at(-1)) ?? PICTURES[0];
  const show = (id: PictureId) =>
    setLayers((previous) =>
      previous.at(-1) === id ? previous : [...previous.filter((item) => item !== id), id],
    );

  const lean = (event: PointerEvent<HTMLDivElement>) => {
    if (still || event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    setTilt({
      x: ((event.clientY - box.top) / box.height - 0.5) * -12,
      y: ((event.clientX - box.left) / box.width - 0.5) * 12,
    });
  };

  return (
    <div className="paint">
      <div
        className="paint__space"
        onPointerMove={lean}
        onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      >
        <motion.div
          className="paint__code"
          role="img"
          aria-label={`Working QR code drawn into ${current.title} by ${current.artist}. It opens github.com/Fuuurma.`}
          animate={{ rotateX: tilt.x, rotateY: tilt.y }}
          transition={{ type: "spring", stiffness: 150, damping: 18 }}
        >
          {layers.map((id) => (
            <motion.img
              key={id}
              src={`/peek/qart-${id}.webp`}
              alt=""
              width={720}
              height={720}
              initial={
                id === PICTURES[0].id
                  ? false
                  : { clipPath: "circle(0% at 50% 50%)" }
              }
              animate={{ clipPath: "circle(75% at 50% 50%)" }}
              transition={{ duration: still ? 0 : 1.1, ease: [0.65, 0, 0.35, 1] }}
            />
          ))}
        </motion.div>
      </div>
      <div className="paint__choice" role="group" aria-label="Choose the picture">
        {PICTURES.map((picture) => (
          <button
            key={picture.id}
            type="button"
            aria-pressed={current.id === picture.id}
            aria-label={`${picture.title}, ${picture.artist}`}
            onClick={() => show(picture.id)}
          >
            <img src={`/peek/thumb-${picture.id}.webp`} alt="" width={96} height={96} />
          </button>
        ))}
        <p className="paint__scan">Point your phone at it. It works.</p>
      </div>
      <div className="paint__take">
        <a className="paint__save" href={`/peek/qart-${current.id}.webp`} download>
          Save painting
        </a>
        <p>
          This phone cannot scan its own screen. Save the painting — or open the
          studio.
        </p>
      </div>
    </div>
  );
}
