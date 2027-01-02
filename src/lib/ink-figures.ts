import { clamp, stepSpring, type SpringState } from "./spring-motion.ts";

type Distance = (x: number, y: number, z: number, time: number) => number;
type Stain = (x: number, y: number, z: number, time: number) => number;

export interface InkFigure {
  distance: Distance;
  stain?: Stain;
  yaw: number;
  pitch: number;
  roll: number;
  swing: number;
}

const { abs, cos, hypot, max, min, sin, sqrt } = Math;

function sphere(x: number, y: number, z: number, r: number): number {
  return sqrt(x * x + y * y + z * z) - r;
}

function box(
  x: number,
  y: number,
  z: number,
  bx: number,
  by: number,
  bz: number,
  round = 0,
): number {
  const qx = abs(x) - bx + round;
  const qy = abs(y) - by + round;
  const qz = abs(z) - bz + round;
  const ox = max(qx, 0);
  const oy = max(qy, 0);
  const oz = max(qz, 0);
  return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, qy, qz), 0) - round;
}

function cylinder(x: number, y: number, z: number, r: number, h: number): number {
  const dx = sqrt(x * x + z * z) - r;
  const dy = abs(y) - h;
  return min(max(dx, dy), 0) + hypot(max(dx, 0), max(dy, 0));
}

function capsule(
  x: number,
  y: number,
  z: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const h = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return sphere(x - ax - dx * h, y - ay - dy * h, z, r);
}

function blend(a: number, b: number, k: number): number {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
}

const noughtsAndCrosses: Distance = (x, y, z) => {
  const ring = hypot(hypot(x - 0.36, y + 0.3) - 0.46, z + 0.2) - 0.15;
  const cx = x + 0.36;
  const cy = y - 0.32;
  const cz = z - 0.2;
  const u = (cx + cy) * Math.SQRT1_2;
  const v = (cx - cy) * Math.SQRT1_2;
  const cross = min(
    box(u, v, cz, 0.68, 0.145, 0.145, 0.05),
    box(u, v, cz, 0.145, 0.68, 0.145, 0.05),
  );
  return min(ring, cross);
};

const pawn: Distance = (x, y, z) => {
  const r = hypot(x, z);
  const head = sphere(x, y - 0.52, z, 0.33);
  const collar = cylinder(x, y - 0.14, z, 0.24, 0.01) - 0.03;
  const flare = 0.1 + 0.3 * clamp((0.2 - y) / 0.85, 0, 1) ** 2.4;
  const body = max(r - flare, abs(y + 0.22) - 0.44) * 0.8;
  const foot = cylinder(x, y + 0.72, z, 0.48, 0.09) - 0.05;
  return blend(min(head, collar), blend(body, foot, 0.14), 0.06);
};

const HEAVY = 2;
const CARD_FIELD = 0.62;
const CARD_OVAL = 0.1;
const CARD_LEAN = 0.24;
const CARD_DEPTH = -0.3;

function onCard(x: number, y: number): [number, number] {
  const px = x + 0.34;
  const py = y - 0.1;
  return [
    px * cos(CARD_LEAN) + py * sin(CARD_LEAN),
    -px * sin(CARD_LEAN) + py * cos(CARD_LEAN),
  ];
}

const pawnAndCard: Distance = (x, y, z, time) => {
  const [u, v] = onCard(x, y);
  const card = box(u, v, z - CARD_DEPTH, 0.56, 0.84, 0.05, 0.04);
  const near = hypot(max(hypot(x - 0.42, z - 0.26) - 0.54, 0), max(abs(y + 0.12) - 0.88, 0));
  if (near > 0.2) return min(card, near);
  const piece = pawn(x - 0.42, y + 0.1, z - 0.26, time);
  return min(card, piece);
};

const cardStain: Stain = (x, y, z) => {
  if (abs(z - CARD_DEPTH) > 0.09) return HEAVY;
  const [u, v] = onCard(x, y);
  if (abs(u) > 0.46 || abs(v) > 0.74) return -1;
  const along = (u + v) * Math.SQRT1_2;
  const across = (u - v) * Math.SQRT1_2;
  return hypot(along / 0.56, across / 0.3) < 1 ? CARD_OVAL : CARD_FIELD;
};

const FLAME_FOOT = -0.32;
const FLAME = 0.86;
const BURN_SCALE = 0.84;
const BURN_RISE = 0.08;
const TOKEN_GAP = 0.25;
const TOKEN_TOP = 0.1;
const TOKEN_SIDE = 0.84;

function tongue(
  x: number,
  y: number,
  z: number,
  foot: number,
  height: number,
  girth: number,
): number {
  const rise = clamp((y - foot) / height, 0, 1);
  const waist = girth * 1.62 * sqrt(rise) * (1 - rise) ** 0.8;
  return max(hypot(x, z) - waist, foot - y, y - foot - height);
}

function flameSway(y: number, time: number): number {
  const free = clamp(y - FLAME_FOOT, 0, 1.4);
  return 0.17 * sin(free * 3.5 - 0.5) + 0.07 * free * sin(y * 3 - time * 2.6);
}

const burningTokens: Distance = (px, py, pz, time) => {
  const x = px / BURN_SCALE;
  const y = (py - BURN_RISE) / BURN_SCALE;
  const z = pz / BURN_SCALE;
  let stack = 9;
  for (let i = 0; i < 3; i++) {
    const shift = (i - 1) * (i === 1 ? 0 : 0.05);
    stack = min(stack, cylinder(x - shift, y + 0.9 - i * TOKEN_GAP, z, 0.72, 0.09) - 0.02);
  }
  const sway = flameSway(y, time);
  const main = tongue(x + 0.04 - sway, y, z, FLAME_FOOT, 1.4, 0.4);
  const side = tongue(x - 0.3 - sway * 0.4, y, z, FLAME_FOOT, 0.74, 0.17);
  return min(stack, blend(main, side, 0.05) * 0.55) * BURN_SCALE;
};

const burningStain: Stain = (px, py, pz, time) => {
  const x = px / BURN_SCALE;
  const y = (py - BURN_RISE) / BURN_SCALE;
  const z = pz / BURN_SCALE;
  if (y < FLAME_FOOT + 0.05) {
    if (y > -0.31) return hypot(x - 0.05, z) > 0.6 ? -1 : TOKEN_TOP;
    const level = (y + 0.9) / TOKEN_GAP;
    return level - Math.round(level) > 0.2 ? -1 : TOKEN_SIDE;
  }
  const core = tongue(x + 0.04 - flameSway(y, time), y, 0, FLAME_FOOT, 0.82, 0.24);
  return z > 0 && core < 0 ? -1 : FLAME;
};

const TROPHY_RISE = 0.06;

const trophy: Distance = (x, py, z) => {
  const y = py - TROPHY_RISE;
  const r = hypot(x, z);
  const rise = clamp((y + 0.12) / 0.6, 0, 1);
  const bowl = max(r - 0.12 - 0.44 * sqrt(rise), abs(y - 0.4) - 0.52) * 0.7;
  const cup = max(bowl, -cylinder(x, y - 0.96, z, 0.46, 0.16));
  const handle = hypot(hypot(abs(x) - 0.6, (y - 0.46) * 0.85) - 0.25, z) - 0.075;
  const stem = cylinder(x, y + 0.28, z, 0.1, 0.22);
  const foot = cylinder(x, y + 0.5, z, 0.3, 0.05) - 0.02;
  const plinth = box(x, y + 0.77, z, 0.42, 0.19, 0.34, 0.03);
  return min(cup, max(handle, 0.52 - abs(x)), stem, foot, plinth);
};

const trophyStain: Stain = (x, py, z) => {
  const y = py - TROPHY_RISE;
  if (y > 0.76 && hypot(x, z) < 0.47) return 1;
  if (y < -0.6) return HEAVY;
  if (z < 0.1) return 0;
  const post = abs(x) < 0.1 && y > 0.12 && y < 0.7;
  const flag = x < 0 && x > -0.24 && abs(y - 0.58 - x * 0.5) < 0.08;
  return post || flag ? -1 : 0;
};

const robot: Distance = (x, y, z, time) => {
  const side = abs(x);
  const wave = x > 0 ? 0.16 + 0.12 * sin(time * 2.4) : 0;
  const head = box(x, y - 0.18, z, 0.62, 0.44, 0.4, 0.17);
  const ears = box(side - 0.68, y - 0.18, z, 0.08, 0.17, 0.17, 0.05);
  const mast = capsule(x, y, z, 0, 0.6, 0, 0.84, 0.045);
  const bulb = sphere(x, y - 0.9, z, 0.12);
  const body = box(x, y + 0.6, z, 0.38, 0.27, 0.27, 0.13);
  const arms = capsule(side, y, z, 0.44, -0.48, 0.72, -0.68 + wave * 2, 0.1);
  return min(head, ears, mast, bulb, body, arms) * 0.9;
};

const robotStain: Stain = (x, y, z, time) => {
  if (z < 0.36) return 0;
  const v = y - 0.18;
  if (abs(x) > 0.47 || abs(v) > 0.27) return 0;
  const open = time % 3.8 > 3.65 ? 0.15 : 1;
  return hypot(abs(x) - 0.22, (v - 0.02) / open) < 0.145 ? -1 : 1;
};

const CODE = [
  "1111101011111",
  "1000100110001",
  "1010101010101",
  "1000101110001",
  "1111100011111",
  "0000011010100",
  "1101100101011",
  "0010111001100",
  "1111100110110",
  "1000101011001",
  "1010100101111",
  "1000111010010",
  "1111100110101",
] as const;

const SLAB = 0.77;

const codeSlab: Distance = (x, y, z) => box(x, y, z, SLAB, SLAB, 0.1, 0.03);

const codeStain: Stain = (x, y, z) => {
  if (z < 0.08) return 0;
  const reach = SLAB - 0.07;
  const column = Math.floor(((x + reach) / (2 * reach)) * CODE.length);
  const row = Math.floor(((reach - y) / (2 * reach)) * CODE.length);
  return CODE[row]?.[column] === "1" ? 1 : -1;
};

const STUD_PITCH = 0.54;

function brick(x: number, y: number, z: number, long: number): number {
  const half = (long * STUD_PITCH) / 2;
  const body = box(x, y, z, half - 0.015, 0.25, STUD_PITCH / 2 - 0.015, 0.03);
  const nearest = clamp(Math.round((x + half) / STUD_PITCH - 0.5), 0, long - 1);
  const studX = x + half - (nearest + 0.5) * STUD_PITCH;
  return min(body, cylinder(studX, y - 0.35, z, 0.17, 0.12));
}

const bricks: Distance = (x, y, z, time) => {
  const lift = 0.06 + 0.06 * sin(time * 1.1);
  return min(
    brick(x, y + 0.42, z, 3),
    brick(x + 0.27, y - 0.3 - lift, z, 2),
  );
};

function bubble(x: number, y: number, z: number, w: number, h: number): number {
  const body = box(x, y, z, w, h, 0.13, 0.12);
  const tail = capsule(x, y, z, -w * 0.55, -h * 0.7, -w * 0.82, -h - 0.17, 0.08);
  return blend(body, tail, 0.12);
}

const bubbles: Distance = (x, y, z, time) => {
  const nod = 0.05 * sin(time * 1.3);
  return min(
    bubble(x + 0.24, y - 0.36 - nod, z + 0.2, 0.6, 0.36),
    bubble(-(x - 0.26), y + 0.34 - nod, z - 0.2, 0.56, 0.33),
  );
};

const bubbleStain: Stain = (x, y, z) => {
  if (z < 0.24) return 0;
  const dots = min(
    hypot(x - 0.02, y + 0.34),
    hypot(x - 0.26, y + 0.34),
    hypot(x - 0.5, y + 0.34),
  );
  return dots < 0.08 ? 1 : 0;
};

const TRAIN_SCALE = 1.3;

const train: Distance = (px, py, pz) => {
  const x = px * TRAIN_SCALE;
  const y = py * TRAIN_SCALE;
  const z = pz * TRAIN_SCALE;
  const slope = max(0, z - 0.85) * 0.55 * clamp(y + 0.35, 0, 1);
  const body = box(x, y - 0.08 + slope, z, 0.4, 0.44, 1.4, 0.08);
  const skirt = box(x, y + 0.46, z, 0.32, 0.12, 1.25, 0.02);
  const rail = min(
    box(x - 0.28, y + 0.68, z, 0.05, 0.05, 1.7),
    box(x + 0.28, y + 0.68, z, 0.05, 0.05, 1.7),
  );
  return (min(body, skirt, rail) * 0.8) / TRAIN_SCALE;
};

const trainStain: Stain = (px, py, pz) => {
  const x = px * TRAIN_SCALE;
  const y = py * TRAIN_SCALE;
  const z = pz * TRAIN_SCALE;
  if (y < -0.4) return 0;
  if (z > 1.2) {
    if (y > 0.06 && y < 0.38 && abs(x) < 0.3) return 1;
    return -1;
  }
  if (abs(x) > 0.37) {
    if (y > 0.08 && y < 0.32 && z < 1.05) return (z + 2.2) % 0.42 < 0.3 ? 1 : -1;
    if (y < -0.18 && y > -0.3) return 1;
  }
  return 0;
};

export const INK_FIGURES: Readonly<Record<string, InkFigure>> = {
  "tic-tac-toe": { distance: noughtsAndCrosses, yaw: -0.35, pitch: 0.22, roll: 0, swing: 0.4 },
  "gambit-deck": { distance: pawnAndCard, stain: cardStain, yaw: 0.1, pitch: 0.16, roll: 0, swing: 0.28 },
  burned: { distance: burningTokens, stain: burningStain, yaw: 0, pitch: 0.3, roll: 0, swing: 0.12 },
  benxer: { distance: trophy, stain: trophyStain, yaw: 0.12, pitch: 0.24, roll: 0, swing: 0.3 },
  triail: { distance: robot, stain: robotStain, yaw: 0.1, pitch: 0.06, roll: 0, swing: 0.3 },
  qart: { distance: codeSlab, stain: codeStain, yaw: -0.42, pitch: 0.2, roll: 0.08, swing: 0.25 },
  bloxs: { distance: bricks, yaw: 0.5, pitch: 0.34, roll: 0, swing: 0.3 },
  linkup: { distance: bubbles, stain: bubbleStain, yaw: 0.3, pitch: 0.1, roll: 0, swing: 0.3 },
  putarenfe: { distance: train, stain: trainStain, yaw: 0.95, pitch: 0.3, roll: 0, swing: 0.14 },
};

const LIGHT = [-0.46, 0.72, 0.52] as const;
const REACH = 1.45;
const STEPS = 30;
const HIT = 0.012;

export interface Turn {
  yaw: number;
  pitch: number;
  roll: number;
}

export type Matrix = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
];

export function turnMatrix({ yaw, pitch, roll }: Turn): Matrix {
  const cy = cos(yaw);
  const sy = sin(yaw);
  const cp = cos(pitch);
  const sp = sin(pitch);
  const cr = cos(roll);
  const sr = sin(roll);
  return [
    cy * cr + sy * sp * sr,
    -cy * sr + sy * sp * cr,
    -sy * cp,
    cp * sr,
    cp * cr,
    sp,
    sy * cr - cy * sp * sr,
    -sy * sr - cy * sp * cr,
    cy * cp,
  ];
}

export function missesFigure(
  figure: InkFigure,
  m: Matrix,
  u: number,
  v: number,
  spread: number,
  time: number,
): boolean {
  const ox = m[0] * u + m[1] * v;
  const oy = m[3] * u + m[4] * v;
  const oz = m[6] * u + m[7] * v;
  let depth = REACH;
  while (depth > -REACH) {
    const d = figure.distance(ox + m[2] * depth, oy + m[5] * depth, oz + m[8] * depth, time);
    if (d < spread + HIT) return false;
    depth -= max(d - spread, 0.03);
  }
  return true;
}

export function figureTone(
  figure: InkFigure,
  m: Matrix,
  u: number,
  v: number,
  time: number,
  glowing: boolean,
): number {
  if (u * u + v * v > REACH * REACH) return -1;
  const { distance } = figure;
  const ox = m[0] * u + m[1] * v;
  const oy = m[3] * u + m[4] * v;
  const oz = m[6] * u + m[7] * v;
  const half = sqrt(REACH * REACH - u * u - v * v);
  let depth = half;
  let x = 0;
  let y = 0;
  let z = 0;
  let struck = false;
  for (let i = 0; i < STEPS; i++) {
    x = ox + m[2] * depth;
    y = oy + m[5] * depth;
    z = oz + m[8] * depth;
    const d = distance(x, y, z, time);
    if (d < HIT) {
      struck = true;
      break;
    }
    depth -= d;
    if (depth < -half) return -1;
  }
  if (!struck) return -1;

  const e = 0.02;
  const base = distance(x, y, z, time);
  let nx = distance(x + e, y, z, time) - base;
  let ny = distance(x, y + e, z, time) - base;
  let nz = distance(x, y, z + e, time) - base;
  const length = hypot(nx, ny, nz) || 1;
  nx /= length;
  ny /= length;
  nz /= length;
  const sx = m[0] * nx + m[3] * ny + m[6] * nz;
  const sy = m[1] * nx + m[4] * ny + m[7] * nz;
  const sz = m[2] * nx + m[5] * ny + m[8] * nz;

  const lit = clamp(sx * LIGHT[0] + sy * LIGHT[1] + sz * LIGHT[2], 0, 1);
  const rim = clamp(1 - sz, 0, 1) ** 3;
  const stain = figure.stain?.(x, y, z, time) ?? 0;
  if (glowing) {
    const face = 0.12 + 0.88 * lit ** 1.3 + rim * 0.25;
    if (stain === HEAVY) return 0.6 + 0.4 * lit;
    if (stain > 0) return stain === 1 ? 0.03 : stain * 0.5;
    return clamp(stain < 0 ? max(face, 0.8) : face, 0.05, 1);
  }
  const shade = 0.1 + 0.95 * (1 - lit) ** 1.25 + rim * 0.35;
  if (stain === HEAVY) return clamp(0.55 + shade * 0.55, 0, 1);
  if (stain > 0) return stain;
  return clamp(stain < 0 ? shade * 0.3 : shade, 0.06, 1);
}

export interface FigureSeat {
  x: number;
  y: number;
}

export interface FigureSeats {
  wide: FigureSeat;
  compact: FigureSeat;
}

export const FIGURE_SEATS: Readonly<Record<string, FigureSeats>> = {
  "tic-tac-toe": { wide: { x: 24, y: 20 }, compact: { x: 27, y: 11 } },
  "gambit-deck": { wide: { x: 50, y: 17 }, compact: { x: 73, y: 11 } },
  burned: { wide: { x: 76, y: 20 }, compact: { x: 17, y: 30 } },
  benxer: { wide: { x: 9, y: 43 }, compact: { x: 50, y: 28 } },
  triail: { wide: { x: 91, y: 43 }, compact: { x: 83, y: 30 } },
  qart: { wide: { x: 15, y: 79 }, compact: { x: 27, y: 65 } },
  bloxs: { wide: { x: 36, y: 76 }, compact: { x: 73, y: 65 } },
  linkup: { wide: { x: 64, y: 76 }, compact: { x: 21, y: 84 } },
  putarenfe: { wide: { x: 85, y: 79 }, compact: { x: 79, y: 84 } },
};

export const FIGURE_SPAN = {
  wide: { width: 17, height: 30 },
  compact: { width: 27, height: 15 },
  most: 300,
} as const;

export const COMPACT_WIDTH = 760;

export function figureSpan(width: number, height: number, compact: boolean): number {
  const span = compact ? FIGURE_SPAN.compact : FIGURE_SPAN.wide;
  return min((span.width / 100) * width, (span.height / 100) * height, FIGURE_SPAN.most);
}

export interface InkOverlay {
  readonly tone: Float32Array;
  readonly keep: Float32Array;
  readonly awake: boolean;
  watch(repaint: () => void): () => void;
  fill(columns: number, rows: number, cell: number, still: boolean): void;
}

interface Actor {
  figure: InkFigure;
  seats: FigureSeats;
  size: SpringState;
  weight: SpringState;
  arrival: number;
  phase: number;
  pace: number;
  spin: number;
}

const SWELL = { stiffness: 90, damping: 19, mass: 0.9 } as const;
const SPIN_SECONDS = 2.6;
const SPIN_GAP = { least: 1.2, most: 4.2 } as const;
const CHOSEN_SIZE = 1.25;
const RESTING_WEIGHT = 0.82;
const GAZE = { stiffness: 40, damping: 12, mass: 0.8 } as const;
const ARRIVAL_SECONDS = 1.1;
const ARRIVAL_STAGGER = 0.09;

function grain(column: number, row: number, salt: number): number {
  const n = sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n) - 0.5;
}

export class InkFigures implements InkOverlay {
  tone = new Float32Array(0);
  keep = new Float32Array(0);
  private repaint: (() => void) | null = null;
  private glowing = false;
  private actors: Actor[];
  private chosen = -1;
  private nextSpin = 0;
  private random: () => number;
  private pointer: { x: number; y: number } | null = null;
  private gazeX: SpringState = { value: 0, velocity: 0 };
  private gazeY: SpringState = { value: 0, velocity: 0 };
  private present = false;
  private last = 0;

  constructor(ids: readonly string[], random: () => number = Math.random) {
    this.random = random;
    this.actors = ids.flatMap((id, index) => {
      const figure = INK_FIGURES[id];
      const seats = FIGURE_SEATS[id];
      if (!figure || !seats) return [];
      return [
        {
          figure,
          seats,
          size: { value: 1, velocity: 0 },
          weight: { value: RESTING_WEIGHT, velocity: 0 },
          arrival: 0,
          phase: index * 1.9,
          pace: 0.75 + ((index * 0.37) % 0.6),
          spin: 1,
        },
      ];
    });
  }

  get awake(): boolean {
    return this.present && (this.chosen >= 0 || this.actors.some((actor) => actor.arrival < 1 || actor.spin < 1));
  }

  enter(present: boolean): void {
    if (present && !this.present) {
      this.actors.forEach((actor, index) => {
        actor.arrival = -(index * ARRIVAL_STAGGER) / ARRIVAL_SECONDS;
      });
    }
    this.present = present;
  }

  choose(index: number): void {
    this.chosen = index;
    this.repaint?.();
  }

  watch(repaint: () => void): () => void {
    this.repaint = repaint;
    return () => {
      if (this.repaint === repaint) this.repaint = null;
    };
  }

  glow(glowing: boolean): void {
    this.glowing = glowing;
    this.repaint?.();
  }

  look(pointer: { x: number; y: number } | null): void {
    this.pointer = pointer;
  }

  fill(columns: number, rows: number, cell: number, still: boolean): void {
    const cells = columns * rows;
    if (this.tone.length !== cells) {
      this.tone = new Float32Array(cells);
      this.keep = new Float32Array(cells);
    }
    this.tone.fill(-1);
    this.keep.fill(1);

    const now = performance.now() / 1000;
    const dt = this.last > 0 ? min(0.064, now - this.last) : 0;
    this.last = now;
    const time = still ? 0 : now;
    const width = columns * cell;
    const height = rows * cell;
    const compact = width <= COMPACT_WIDTH;
    const radius = figureSpan(width, height, compact) / 2;

    this.gazeX = stepSpring(this.gazeX, still ? 0 : (this.pointer?.x ?? 0), GAZE, dt).state;
    this.gazeY = stepSpring(this.gazeY, still ? 0 : (this.pointer?.y ?? 0), GAZE, dt).state;

    if (!still && this.present && now >= this.nextSpin) {
      const ready = this.actors.filter((actor, index) => actor.spin >= 1 && actor.arrival >= 1 && index !== this.chosen);
      const next = ready[Math.floor(this.random() * ready.length)];
      if (next && this.nextSpin > 0) next.spin = 0;
      this.nextSpin = now + SPIN_GAP.least + this.random() * (SPIN_GAP.most - SPIN_GAP.least);
    }

    const order = this.actors.map((_, index) => index);
    if (this.chosen >= 0) order.sort((a, b) => Number(a === this.chosen) - Number(b === this.chosen));

    for (const index of order) {
      const actor = this.actors[index];
      const size = this.chosen === index ? CHOSEN_SIZE : 1;
      const weight = this.chosen === index ? 1 : RESTING_WEIGHT;
      if (still) {
        actor.size = { value: size, velocity: 0 };
        actor.weight = { value: weight, velocity: 0 };
        actor.arrival = 1;
        actor.spin = 1;
      } else {
        actor.spin = min(1, actor.spin + dt / SPIN_SECONDS);
        actor.size = stepSpring(actor.size, size, SWELL, dt).state;
        actor.weight = stepSpring(actor.weight, weight, SWELL, dt).state;
        if (this.present) actor.arrival = min(1, actor.arrival + dt / ARRIVAL_SECONDS);
      }
      const arrival = clamp(actor.arrival, 0, 1);
      if (arrival <= 0) continue;
      this.print(actor, columns, rows, cell, {
        width,
        height,
        compact,
        radius: radius * actor.size.value,
        halo: max(radius, radius * actor.size.value),
        arrival: 1 - (1 - arrival) ** 3,
        time,
      });
    }
  }

  private print(
    actor: Actor,
    columns: number,
    rows: number,
    cell: number,
    stage: {
      width: number;
      height: number;
      compact: boolean;
      radius: number;
      halo: number;
      arrival: number;
      time: number;
    },
  ): void {
    const { figure, phase } = actor;
    const { radius, halo, arrival, time } = stage;
    const seat = stage.compact ? actor.seats.compact : actor.seats.wide;
    const room = max(0, actor.size.value - 1) * 4;
    const inset = radius * 1.25 * min(1, room);
    const centreX = clamp((seat.x / 100) * stage.width, inset, stage.width - inset);
    const centreY =
      clamp((seat.y / 100) * stage.height, inset, stage.height - inset) +
      (time ? sin(time * 0.6 * actor.pace + phase) * radius * 0.03 : 0);
    const held = clamp((actor.size.value - 1) / (CHOSEN_SIZE - 1), 0, 1);
    const turn = actor.spin * actor.spin * (3 - 2 * actor.spin);
    const matrix = turnMatrix({
      yaw:
        figure.yaw +
        figure.swing * sin(time * 0.45 * actor.pace + phase) +
        this.gazeX.value * held * 0.4 +
        (1 - arrival) * 1.8 +
        Math.PI * 2 * turn,
      pitch: figure.pitch + this.gazeY.value * held * 0.2,
      roll: figure.roll,
    });
    const weight = clamp(actor.weight.value, 0, 1);
    const loose = 1 - arrival;
    const reach = halo * 2.05;
    const left = max(0, Math.floor((centreX - reach) / cell));
    const right = min(columns - 1, Math.ceil((centreX + reach) / cell));
    const top = max(0, Math.floor((centreY - reach) / cell));
    const bottom = min(rows - 1, Math.ceil((centreY + reach) / cell));

    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const at = row * columns + column;
        const x = ((column + 0.5) * cell - centreX) / radius;
        const y = (centreY - (row + 0.5) * cell) / radius;
        const scale = radius / halo;
        const away = hypot(x, y < 0 ? y * 0.78 : y) * scale;
        if (away < 1.6) {
          const edge = clamp((away - 1.02) / 0.58, 0, 1);
          const clear = 1 - arrival * (1 - edge * edge * (3 - 2 * edge));
          if (clear < this.keep[at]) this.keep[at] = clear;
        }
        const u = loose > 0 ? x + grain(column, row, phase) * loose * 1.7 : x;
        const v = loose > 0 ? y + grain(row, column, phase + 1) * loose * 1.7 : y;
        const tone = figureTone(figure, matrix, u, v, time, this.glowing);
        if (tone >= 0) this.tone[at] = tone * weight * arrival;
      }
    }
  }
}

const LETTER_WIDE = 0.98;
const LETTER_TALL = 0.64;

const letter: Distance = (x, y, z) => box(x, y, z, LETTER_WIDE, LETTER_TALL, 0.08, 0.04);

const letterStain: Stain = (x, y, z) => {
  if (z < 0.06) return 0;
  const side = abs(x) / LETTER_WIDE;
  const flap = LETTER_TALL - 0.78 * (1 - side);
  if (abs(y - flap) < 0.05) return 1;
  if (y < flap && abs(y + LETTER_TALL - 0.5 * (1 - side)) < 0.035 && side > 0.3) return 0.7;
  return -1;
};

export const LETTER_FIGURE: InkFigure = {
  distance: letter,
  stain: letterStain,
  yaw: -0.3,
  pitch: 0.16,
  roll: 0.1,
  swing: 0.22,
};
