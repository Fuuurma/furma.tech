import { BAYER_8, bayerThreshold } from "./halftone.ts";
import { clamp } from "./spring-motion.ts";

export const FILL_SECONDS = 0.7;
export const CLEAR_SECONDS = 0.75;
const FULL_DOT = 0.75;
const FRONT = 0.34;
const GRAIN = 0.1;

export interface InkSheet {
  columns: number;
  rows: number;
  cell: number;
  order: Float32Array;
}

export function inkSheet(
  width: number,
  height: number,
  cell: number,
  origin: { x: number; y: number },
  returning: boolean,
): InkSheet {
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const order = new Float32Array(columns * rows);
  const reach = Math.max(
    Math.hypot(origin.x, origin.y),
    Math.hypot(width - origin.x, origin.y),
    Math.hypot(origin.x, height - origin.y),
    Math.hypot(width - origin.x, height - origin.y),
  );
  let least = Infinity;
  let most = -Infinity;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const dx = (column + 0.5) * cell - origin.x;
      const dy = (row + 0.5) * cell - origin.y;
      const far = Math.hypot(dx, dy) / reach;
      const turn = Math.atan2(dy, dx);
      const swell =
        Math.sin(turn * 5 + far * 7) * 0.05 +
        Math.sin(turn * 11 - far * 12 + 1.7) * 0.03 +
        Math.sin(dx * 0.011 + dy * 0.017) * 0.03;
      const grain = (bayerThreshold(BAYER_8, column, row) - 0.5) * GRAIN;
      const at = far + swell * Math.min(1, far * 4) + grain;
      order[row * columns + column] = at;
      least = Math.min(least, at);
      most = Math.max(most, at);
    }
  }
  for (let i = 0; i < order.length; i++) {
    const at = (order[i] - least) / (most - least);
    order[i] = returning ? 1 - at : at;
  }
  return { columns, rows, cell, order };
}

export function inkAt(order: number, progress: number): number {
  const local = clamp((progress * (1 + FRONT) - order) / FRONT, 0, 1);
  return local * local * (3 - 2 * local);
}

export function dotAt(order: number, progress: number, clearing: boolean): number {
  const ink = inkAt(order, progress);
  return FULL_DOT * (clearing ? 1 - ink : ink);
}
