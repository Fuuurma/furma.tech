"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRun } from "@/components/peek/use-run";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

const WORDS = ["How", "many", "tokens", "did", "you", "burn?"] as const;
const ROWS = [
  [0, 1, 2],
  [3, 4, 5],
] as const;
const LIFE = 1500;
const RETURN = 420;
const RESET = LIFE + RETURN;

interface Cell {
  sx: number;
  sy: number;
  x: number;
  y: number;
  wait: number;
  rise: number;
  sway: number;
}

interface Fire {
  bitmap: HTMLCanvasElement;
  cells: Cell[];
  size: number;
  start: number;
}

function noise(seed: number): number {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

function printChip(chip: HTMLElement, ratio: number): HTMLCanvasElement {
  const style = getComputedStyle(chip);
  const { offsetWidth: width, offsetHeight: height } = chip;
  const bitmap = document.createElement("canvas");
  bitmap.width = Math.ceil(width * ratio);
  bitmap.height = Math.ceil(height * ratio);
  const context = bitmap.getContext("2d");
  if (!context) return bitmap;
  context.scale(ratio, ratio);
  context.fillStyle = style.backgroundColor;
  context.fillRect(0, 0, width, height);
  context.fillStyle = style.color;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.textBaseline = "middle";
  const text = (chip.textContent ?? "").toUpperCase();
  const room =
    width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const measured = context.measureText(text).width || 1;
  context.translate(parseFloat(style.paddingLeft), height / 2);
  context.scale(room / measured, 1);
  context.fillText(text, 0, 0);
  return bitmap;
}

export function BurnScene() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const chips = useRef<(HTMLSpanElement | null)[]>([]);
  const fires = useRef(new Map<number, Fire>());
  const frame = useRef(0);
  const reset = useRef(0);
  const still = useStableReducedMotion();
  const [burnt, setBurnt] = useState<readonly number[]>([]);

  const paint = useCallback(function loop(now: number) {
    const node = canvas.current;
    const context = node?.getContext("2d");
    if (!node || !context) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, node.width, node.height);
    for (const [index, fire] of fires.current) {
      const age = now - fire.start;
      for (const cell of fire.cells) {
        const t = (age - cell.wait) / 820;
        if (t >= 1) continue;
        const gone = Math.max(0, t);
        const side = fire.size * (1 - gone * 0.75);
        context.globalAlpha = 1 - gone * gone;
        context.drawImage(
          fire.bitmap,
          cell.sx * ratio,
          cell.sy * ratio,
          fire.size * ratio,
          fire.size * ratio,
          cell.x + Math.sin(gone * 5 + cell.sway * 6) * 16 * gone,
          cell.y - cell.rise * gone * gone,
          side,
          side,
        );
      }
      context.globalAlpha = 1;
      if (age > RESET) {
        fires.current.delete(index);
        setBurnt((current) => current.filter((item) => item !== index));
      }
    }
    frame.current =
      fires.current.size > 0 ? requestAnimationFrame(loop) : 0;
  }, []);

  const burn = useCallback(
    (index: number, delay = 0) => {
      const chip = chips.current[index];
      const node = canvas.current;
      const holder = root.current;
      if (still || !chip || !node || !holder || fires.current.has(index)) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const bounds = node.getBoundingClientRect();
      const wide = Math.round(bounds.width * ratio);
      const high = Math.round(bounds.height * ratio);
      if (node.width !== wide || node.height !== high) {
        node.width = wide;
        node.height = high;
      }
      const box = chip.getBoundingClientRect();
      const size = Math.max(5, box.height / 16);
      const cells: Cell[] = [];
      for (let sy = 0; sy < box.height; sy += size) {
        for (let sx = 0; sx < box.width; sx += size) {
          const seed = index * 999 + sy * 31 + sx;
          cells.push({
            sx,
            sy,
            x: box.left - bounds.left + sx,
            y: box.top - bounds.top + sy,
            wait:
              delay +
              noise(seed) * 280 +
              (sy / box.height) * 240 +
              (1 - sx / box.width) * 160,
            rise: 90 + noise(seed + 7) * 220,
            sway: noise(seed + 13),
          });
        }
      }
      fires.current.set(index, {
        bitmap: printChip(chip, ratio),
        cells,
        size,
        start: performance.now(),
      });
      setBurnt((current) => [...current, index]);
      if (!frame.current) frame.current = requestAnimationFrame(paint);
    },
    [paint, still],
  );

  const burnAll = () => {
    if (burnt.length === WORDS.length) return;
    if (still) {
      setBurnt(WORDS.map((_, index) => index));
      window.clearTimeout(reset.current);
      reset.current = window.setTimeout(() => setBurnt([]), RESET);
      return;
    }
    WORDS.forEach((_, index) => burn(index, index * 60));
  };
  useRun([[1500, () => burn(WORDS.length - 1)]], !still);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(reset.current);
    },
    [],
  );

  return (
    <div ref={root} className="burn">
      <canvas ref={canvas} aria-hidden className="burn__fire" />
      <p className="burn__words">
        {ROWS.map((row) => (
          <span key={row[0]} className="burn__row">
            {row.map((index) => (
              <span key={index}>
                <span
                  ref={(node) => {
                    chips.current[index] = node;
                  }}
                  className={cn(
                    "burn__chip",
                    `burn__chip--${index}`,
                    burnt.includes(index) && "burn__chip--burnt",
                  )}
                  onPointerEnter={() => burn(index)}
                  onPointerDown={() => burn(index)}
                >
                  {WORDS[index]}
                </span>{" "}
              </span>
            ))}
          </span>
        ))}
      </p>
      <button type="button" className="peek-quiet burn__all" onClick={burnAll}>
        Burn them all
      </button>
    </div>
  );
}
