import { clamp } from "./spring-motion.ts";

export const PRINT_SECONDS = 1;
export const FULL_DOT = 0.75;
const INK_DOT = 0.6;
const FRONT = 0.42;

export interface PrintedDot {
  radius: number;
  colour: boolean;
}

export function inkDot(luminance: number, glowing: boolean): number {
  const tone = glowing ? luminance : 1 - luminance;
  return INK_DOT * Math.sqrt(clamp(tone, 0, 1));
}

export function printedDot(
  progress: number,
  distance: number,
  luminance: number,
  glowing: boolean,
): PrintedDot {
  const local = clamp((progress * (1 + FRONT) - distance) / FRONT, 0, 1);
  const ink = inkDot(luminance, glowing);
  if (local < 0.5) return { radius: ink * local * 2, colour: false };
  const grow = (local - 0.5) * 2;
  return { radius: ink + (FULL_DOT - ink) * grow * grow, colour: true };
}

export function dryHeat(heat: number, seconds: number): number {
  const next = heat - seconds / 0.8;
  return next > 0 ? next : 0;
}
