import { clamp } from "./spring-motion.ts";

const WAVES = [
  { size: 0.082, across: 1.5, away: 2.1, pace: 0.95 },
  { size: 0.046, across: -2.7, away: 3.9, pace: 1.3 },
  { size: 0.026, across: 4.4, away: 7.3, pace: 1.9 },
  { size: 0.0125, across: -7.5, away: 15, pace: 2.9 },
  { size: 0.006, across: 13, away: 27, pace: 4.1 },
] as const;
const PEAK = 0.24;
const STEP = 0.6;
const NEAREST = 1.45;
const RING_LIFE = 3.2;
const RING_PACE = 0.95;
const RING_WIDTH = 0.11;
const RINGS = 8;
const CALM = 119.8;

interface Ring {
  x: number;
  z: number;
  age: number;
  power: number;
}

export interface SwellOptions {
  columns: number;
  rows: number;
  horizon: number;
  lines: readonly number[];
  span: number;
  night: boolean;
}

export class Swell {
  readonly columns: number;
  readonly rows: number;
  readonly horizon: number;
  readonly tone: Float32Array;
  readonly fronts: Float32Array[];
  readonly rings: Ring[] = [];
  private readonly lines: readonly number[];
  private readonly reach: number;
  private readonly span: number;
  private readonly night: boolean;
  private readonly skyline: Float32Array;
  private time = CALM;

  constructor({ columns, rows, horizon, lines, span, night }: SwellOptions) {
    this.columns = columns;
    this.rows = rows;
    this.horizon = horizon;
    this.lines = lines;
    this.reach = lines[0] - horizon;
    this.span = span;
    this.night = night;
    this.tone = new Float32Array(columns * rows);
    this.skyline = new Float32Array(columns);
    this.fronts = lines.map(() => new Float32Array(columns));
  }

  depthOf(line: number): number {
    return this.reach / (this.lines[line] - this.horizon);
  }

  step(dt: number): void {
    this.time += dt;
    for (const ring of this.rings) ring.age += dt;
    while (this.rings.length && this.rings[0].age > RING_LIFE) this.rings.shift();
  }

  ring(column: number, row: number, power: number): void {
    if (row <= this.horizon + 2) return;
    this.ringAt(column, this.reach / (row - this.horizon), power);
  }

  ringAt(column: number, z: number, power: number): void {
    if (this.rings.length >= RINGS) this.rings.shift();
    this.rings.push({ x: this.across(column, z), z, age: 0, power });
  }

  height(column: number, z: number): number {
    const x = this.across(column, z);
    let height = 0;
    for (const wave of WAVES) {
      const sin = Math.sin(wave.across * x + wave.away * z + wave.pace * this.time);
      height += this.size(wave, z) * (sin + PEAK * (2 * sin * sin - 1));
    }
    for (const ring of this.rings) height += this.ripple(ring, x, z);
    return height;
  }

  surface(column: number, z: number): number {
    return this.horizon + (this.reach / z) * (1 - this.height(column, z));
  }

  print(): Float32Array {
    const { tone, columns, rows, horizon, reach, skyline, night } = this;
    tone.fill(0);
    skyline.fill(rows);
    let line = this.lines.length - 1;
    const most = (rows - horizon) * NEAREST;
    for (let fall = most; fall > 1; fall -= STEP) {
      const z = reach / fall;
      while (line >= 0 && z >= this.depthOf(line)) this.fronts[line--].set(skyline);
      const left = this.across(0, z);
      const stride = this.across(1, z) - left;
      const turns = WAVES.map((wave) => {
        const at = wave.across * left + wave.away * z + wave.pace * this.time;
        const size = this.size(wave, z);
        return {
          size,
          away: size * wave.away,
          across: size * wave.across,
          sin: Math.sin(at),
          cos: Math.cos(at),
          stepSin: Math.sin(wave.across * stride),
          stepCos: Math.cos(wave.across * stride),
        };
      });
      const haze = clamp((fall - 1) / (reach * 0.3), 0, 1);
      for (let column = 0; column < columns; column++) {
        let height = 0;
        let away = 0;
        let across = 0;
        for (const turn of turns) {
          height += turn.size * (turn.sin + PEAK * (2 * turn.sin * turn.sin - 1));
          const lean = turn.cos * (1 + 4 * PEAK * turn.sin);
          away += turn.away * lean;
          across += turn.across * lean;
          const sin = turn.sin * turn.stepCos + turn.cos * turn.stepSin;
          turn.cos = turn.cos * turn.stepCos - turn.sin * turn.stepSin;
          turn.sin = sin;
        }
        if (this.rings.length) {
          const x = left + column * stride;
          for (const ring of this.rings) {
            const ripple = this.ripple(ring, x, z);
            height += ripple;
            away += ripple * 5;
          }
        }
        const top = horizon + fall * (1 - height);
        const from = skyline[column];
        if (top >= from) continue;
        skyline[column] = top;
        const light = away * 0.95 + across * 0.6 + height * 1.6;
        const lit = clamp(0.5 + (night ? light : -light) * 0.95, 0, 1);
        const ink = (night ? 0.012 + 0.74 * lit ** 2.3 : 0.015 + 0.72 * lit ** 2) * (0.4 + 0.6 * haze);
        for (let row = Math.max(0, Math.ceil(top)); row < from && row < rows; row++) {
          tone[row * columns + column] = ink;
        }
      }
    }
    while (line >= 0) this.fronts[line--].set(skyline);
    return tone;
  }

  private across(column: number, z: number): number {
    return (column / this.columns - 0.5) * this.span * z;
  }

  private size(wave: (typeof WAVES)[number], z: number): number {
    const set = 1 + 0.3 * Math.sin(this.time * 0.4);
    return (wave.size * set) / (1 + (z * wave.away * 0.045) ** 2);
  }

  private ripple(ring: Ring, x: number, z: number): number {
    const dx = x - ring.x;
    const dz = z - ring.z;
    const front = ring.age * RING_PACE;
    const most = front + RING_WIDTH * 2.4;
    const far = dx * dx + dz * dz;
    if (far > most * most) return 0;
    const at = (Math.sqrt(far) - front) / RING_WIDTH;
    if (at < -2.4) return 0;
    return ring.power * Math.exp(-ring.age * 1.3 - at * at) * Math.cos(at * 2.6);
  }
}

const GRAVITY = 2700;
const BUOYANCY = 62;
const DRAG = 8.5;
const LEAN = 0.5;

export interface FloaterOptions {
  char: string;
  x: number;
  line: number;
  width: number;
  size: number;
  wait?: number;
}

export class Floater {
  readonly char: string;
  readonly home: number;
  readonly line: number;
  readonly width: number;
  readonly size: number;
  readonly ball: boolean;
  x: number;
  y = 0;
  tilt = 0;
  held = false;
  hand = { x: 0, y: 0 };
  vx = 0;
  vy = 0;
  private spin = 0;
  private wait: number;
  private flying = false;
  private placed = false;

  constructor({ char, x, line, width, size, wait = 0 }: FloaterOptions) {
    this.char = char;
    this.home = x;
    this.x = x;
    this.line = line;
    this.width = width;
    this.size = size;
    this.wait = wait;
    this.ball = char === ".";
  }

  rest(level: number, slope: number): void {
    this.x = this.home;
    this.y = level;
    this.tilt = Math.atan(slope) * LEAN;
    this.placed = true;
  }

  dunk(force: number): void {
    if (!this.flying) this.vy += force * this.size;
  }

  step(dt: number, level: number, slope: number, width: number): number {
    if (!this.placed) {
      this.y = level + this.size * 1.15;
      this.placed = true;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      this.y = level + this.size * 1.15;
      return 0;
    }
    let splash = 0;
    if (this.held) {
      this.vx += ((this.hand.x - this.x) * 420 - this.vx * 34) * dt;
      this.vy += ((this.hand.y - this.y) * 420 - this.vy * 34) * dt;
      this.flying = this.y < level - 4;
    } else {
      this.vx += ((this.home - this.x) * (this.flying ? 3 : 15) - this.vx * (this.flying ? 0.6 : 4.6)) * dt;
      if (this.flying && this.y < level) {
        this.vy += GRAVITY * dt;
      } else {
        if (this.flying) {
          splash = clamp(this.vy / 1600, 0, 1);
          this.vy *= this.ball && this.vy > 420 ? -0.56 : 0.34;
          this.flying = this.vy < 0;
        }
        if (!this.flying) this.vy += ((level - this.y) * BUOYANCY - this.vy * DRAG) * dt;
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const edge = this.width / 2;
    if (this.x < edge || this.x > width - edge) {
      this.x = clamp(this.x, edge, width - edge);
      this.vx *= -0.5;
    }
    const lean = clamp(Math.atan(slope) * LEAN + this.vx * 0.00055, -0.6, 0.6);
    if (this.ball) {
      this.tilt += (this.vx / this.size) * dt;
    } else {
      this.spin += ((lean - this.tilt) * 70 - this.spin * 9) * dt;
      this.tilt += this.spin * dt;
    }
    return splash;
  }

  holds(x: number, y: number): boolean {
    const pad = this.ball ? this.size * 0.1 : this.size * 0.03;
    const tall = this.ball ? this.size * 0.16 : this.size * 0.74;
    return Math.abs(x - this.x) < this.width / 2 + pad && y > this.y - tall - pad && y < this.y + pad;
  }
}
