import {
  INK_FIGURES,
  LETTER_FIGURE,
  figureTone,
  missesFigure,
  turnMatrix,
  type InkFigure,
} from "./ink-figures.ts";
import { clamp } from "./spring-motion.ts";

export const TRAVEL_SECONDS = 0.85;
const FULL_TURN = Math.PI * 2;
const TINY = 0.0001;
const BLOCK = 4;
const SCATTER = 1.6;

export interface Stand {
  x: number;
  y: number;
  radius: number;
  presence: number;
}

export interface InkMark {
  column: number;
  row: number;
  tone: number;
}

export function travellerFigure(id: string): InkFigure | null {
  if (id === "letter") return LETTER_FIGURE;
  return INK_FIGURES[id] ?? null;
}

export function easeTravel(t: number): number {
  const at = clamp(t, 0, 1);
  return at < 0.5 ? 4 * at ** 3 : 1 - (-2 * at + 2) ** 3 / 2;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function meltFigure(from: InkFigure, to: InkFigure, t: number): InkFigure {
  if (t <= TINY || from === to) return t <= TINY ? from : to;
  if (t >= 1 - TINY) return to;
  const near = t < 0.5 ? from : to;
  return {
    distance: (x, y, z, time) =>
      mix(from.distance(x, y, z, time), to.distance(x, y, z, time), t) * 0.85,
    stain: Math.abs(t - 0.5) > 0.22 ? near.stain : undefined,
    yaw: mix(from.yaw, to.yaw, t),
    pitch: mix(from.pitch, to.pitch, t),
    roll: mix(from.roll, to.roll, t),
    swing: mix(from.swing, to.swing, t),
  };
}

export function grain(column: number, row: number, salt: number): number {
  const n = Math.sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n) - 0.5;
}

export class InkTravel {
  private from: InkFigure | null = null;
  private to: InkFigure | null = null;
  private start: Stand = { x: 0, y: 0, radius: 1, presence: 0 };
  private goal: Stand = { x: 0, y: 0, radius: 1, presence: 0 };
  private progress = 1;
  private turns = 0;

  get travelling(): boolean {
    return this.progress < 1;
  }

  get visible(): boolean {
    return this.to !== null && (this.travelling || this.goal.presence > 0);
  }

  get stand(): Stand {
    const t = easeTravel(this.progress);
    const arc = Math.sin(Math.PI * t);
    return {
      x: mix(this.start.x, this.goal.x, t),
      y: mix(this.start.y, this.goal.y, t) - arc * this.goal.radius * 0.18,
      radius: Math.max(1, mix(this.start.radius, this.goal.radius, t)),
      presence: mix(this.start.presence, this.goal.presence, t),
    };
  }

  settle(figure: InkFigure, stand: Stand): void {
    this.from = figure;
    this.to = figure;
    this.start = stand;
    this.goal = stand;
    this.progress = 1;
  }

  send(figure: InkFigure, goal: Stand, origin?: Stand, direction: 1 | -1 = 1): void {
    const here = this.stand;
    const shown = this.to !== null && here.presence > 0.05;
    this.from = shown ? (this.progress < 0.5 ? this.from : this.to) : figure;
    this.start = shown
      ? here
      : (origin ?? { ...goal, radius: goal.radius * 0.7, presence: 0 });
    this.to = figure;
    this.goal = goal;
    this.progress = 0;
    this.turns = direction;
  }

  move(goal: Stand): void {
    this.goal = goal;
    if (!this.travelling) this.start = goal;
  }

  step(dt: number): void {
    this.progress = Math.min(1, this.progress + dt / TRAVEL_SECONDS);
  }

  print(
    cell: number,
    time: number,
    gaze: { x: number; y: number },
    glowing: boolean,
    mark: (at: InkMark) => void,
  ): void {
    if (!this.from || !this.to) return;
    const stand = this.stand;
    if (stand.presence <= 0.01) return;
    const t = easeTravel(this.progress);
    const figure = meltFigure(this.from, this.to, t);
    const matrix = turnMatrix({
      yaw: figure.yaw + figure.swing * Math.sin(time * 0.45) + gaze.x * 0.45 + FULL_TURN * this.turns * t,
      pitch: figure.pitch + gaze.y * 0.22,
      roll: figure.roll,
    });
    const loose = Math.max(1 - stand.presence, Math.sin(Math.PI * t) * 0.16);
    const reach = stand.radius * 1.45;
    const left = Math.floor((stand.x - reach) / cell);
    const right = Math.ceil((stand.x + reach) / cell);
    const top = Math.floor((stand.y - reach) / cell);
    const bottom = Math.ceil((stand.y + reach) / cell);
    const spread = ((BLOCK / 2) * Math.SQRT2 * cell) / stand.radius + loose * SCATTER * Math.SQRT1_2;
    for (let blockRow = top; blockRow <= bottom; blockRow += BLOCK) {
      for (let blockColumn = left; blockColumn <= right; blockColumn += BLOCK) {
        const middleX = ((blockColumn + BLOCK / 2) * cell - stand.x) / stand.radius;
        const middleY = (stand.y - (blockRow + BLOCK / 2) * cell) / stand.radius;
        if (missesFigure(figure, matrix, middleX, middleY, spread, time)) continue;
        for (let row = blockRow; row < blockRow + BLOCK; row++) {
          for (let column = blockColumn; column < blockColumn + BLOCK; column++) {
            const x = ((column + 0.5) * cell - stand.x) / stand.radius;
            const y = (stand.y - (row + 0.5) * cell) / stand.radius;
            const u = loose > 0 ? x + grain(column, row, 1) * loose * SCATTER : x;
            const v = loose > 0 ? y + grain(row, column, 2) * loose * SCATTER : y;
            const tone = figureTone(figure, matrix, u, v, time, glowing);
            if (tone > 0) mark({ column, row, tone: tone * stand.presence });
          }
        }
      }
    }
  }
}
