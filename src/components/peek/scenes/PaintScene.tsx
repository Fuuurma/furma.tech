"use client";

import { useState, type PointerEvent } from "react";
import { motion } from "framer-motion";
import {
  PICTURES,
  currentPaintPicture,
  initialPaintLayers,
  paintTilt,
  showPaintPicture,
  type PaintLayers,
  type PaintPictureId,
} from "@/lib/paint-scene";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

export function PaintScene() {
  const still = useStableReducedMotion();
  const [layers, setLayers] = useState<PaintLayers>(initialPaintLayers);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const current = currentPaintPicture(layers);
  const show = (id: PaintPictureId) =>
    setLayers((previous) => showPaintPicture(previous, id));

  const lean = (event: PointerEvent<HTMLDivElement>) => {
    if (still || event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    setTilt(paintTilt(event.clientX, event.clientY, box));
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
