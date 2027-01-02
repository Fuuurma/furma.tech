import { clamp } from "./spring-motion.ts";

const COLUMN = 10;
const NEAR = 1.1;
const FULLNESS = 0.64;
const STAGGER = 0.34;
const SWIRL = 1.5;
const STEP = 1 / 90;

export interface WordShape {
  count: number;
  spacing: number;
  x: Float32Array;
  y: Float32Array;
}

export function wordShape(
  alpha: (x: number, y: number) => number,
  box: { left: number; top: number; width: number; height: number },
  wanted: number,
): WordShape {
  let area = 0;
  for (let y = 0.5; y < box.height; y++) {
    for (let x = 0.5; x < box.width; x++) if (alpha(x, y) > 0.5) area++;
  }
  const spacing = Math.max(1.5, Math.sqrt(area / Math.max(1, wanted) / 0.866));
  const found: { x: number; y: number }[] = [];
  const lift = spacing * 0.866;
  for (let row = 0; row * lift < box.height; row++) {
    const y = (row + 0.5) * lift;
    for (let x = (row % 2 ? 0.75 : 0.25) * spacing; x < box.width; x += spacing) {
      if (alpha(x, y) > 0.5) found.push({ x: x + box.left, y: y + box.top });
    }
  }
  found.sort((a, b) => Math.floor(a.x / COLUMN) - Math.floor(b.x / COLUMN) || a.y - b.y);
  return {
    count: found.length,
    spacing,
    x: Float32Array.from(found, (point) => point.x),
    y: Float32Array.from(found, (point) => point.y),
  };
}

export class WordSwarm {
  readonly size: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly grow: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private tx: Float32Array;
  private ty: Float32Array;
  private wait: Float32Array;
  private pace: Float32Array;
  private radius = 2;
  private goal = 2;
  private seen = 0;
  settled = true;

  constructor(size: number, random: () => number = Math.random) {
    this.size = size;
    const make = () => new Float32Array(size);
    this.x = make();
    this.y = make();
    this.grow = make();
    this.vx = make();
    this.vy = make();
    this.tx = make();
    this.ty = make();
    this.wait = make();
    this.pace = make().map(() => 5.6 + random() * 2.2);
  }

  scatter(width: number, height: number, random: () => number = Math.random): void {
    this.seen = 0;
    for (let i = 0; i < this.size; i++) {
      const turn = random() * Math.PI * 2;
      const far = Math.sqrt(random());
      this.x[i] = width * (0.5 + Math.cos(turn) * far * 0.34);
      this.y[i] = height * (0.5 + Math.sin(turn) * far * 0.17);
      this.vx[i] = 0;
      this.vy[i] = 0;
      this.grow[i] = 0.5;
    }
  }

  place(shape: WordShape): void {
    this.seen = 1;
    this.aim(shape);
    this.radius = this.goal;
    this.x.set(this.tx);
    this.y.set(this.ty);
    this.vx.fill(0);
    this.vy.fill(0);
    this.wait.fill(0);
    this.grow.fill(1);
    this.settled = true;
  }

  gather(shape: WordShape): void {
    this.aim(shape);
    this.settled = false;
    let least = Infinity;
    let most = -Infinity;
    for (let i = 0; i < this.size; i++) {
      least = Math.min(least, this.tx[i]);
      most = Math.max(most, this.tx[i]);
    }
    const span = Math.max(1, most - least);
    for (let i = 0; i < this.size; i++) {
      this.wait[i] = (STAGGER * (this.tx[i] - least)) / span + 0.06 * ((i * 0.618) % 1);
      const dx = this.tx[i] - this.x[i];
      const dy = this.ty[i] - this.y[i];
      const side = (Math.sin(this.ty[i] * 0.05) + Math.sin(i * 0.013)) * 0.5;
      this.vx[i] += -dy * side * SWIRL * 0.4;
      this.vy[i] += dx * side * SWIRL + Math.sin(this.tx[i] * 0.02) * 26;
    }
  }

  step(seconds: number): void {
    if (this.settled) return;
    const pieces = Math.max(1, Math.ceil(Math.min(seconds, 0.05) / STEP));
    const dt = Math.min(seconds, 0.05) / pieces;
    this.seen = Math.min(1, this.seen + seconds / 0.9);
    this.radius += (this.goal - this.radius) * Math.min(1, seconds * 5);
    let away = 0;
    for (let i = 0; i < this.size; i++) {
      for (let piece = 0; piece < pieces; piece++) {
        const held = this.wait[i] > 0;
        if (held) this.wait[i] -= dt;
        const w = this.pace[i];
        const pull = held ? 0 : w * w;
        this.vx[i] += ((this.tx[i] - this.x[i]) * pull - this.vx[i] * 2 * w) * dt;
        this.vy[i] += ((this.ty[i] - this.y[i]) * pull - this.vy[i] * 2 * w) * dt;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
      }
      const far = Math.hypot(this.tx[i] - this.x[i], this.ty[i] - this.y[i]);
      const size = this.wait[i] > 0 && this.seen >= 1 ? 1 : 1 - 0.5 * clamp(far / 70, 0, 1);
      this.grow[i] += (size - this.grow[i]) * Math.min(1, seconds * 9);
      if (far > NEAR || this.wait[i] > 0) away++;
    }
    if (away <= this.size * 0.004 && this.seen >= 1) this.settled = true;
  }

  get strength(): number {
    return this.seen;
  }

  dot(i: number): number {
    return this.radius * this.grow[i];
  }

  private aim(shape: WordShape): void {
    this.goal = shape.spacing * FULLNESS;
    const last = Math.max(1, shape.count);
    for (let i = 0; i < this.size; i++) {
      const at = Math.min(last - 1, Math.floor((i * last) / this.size));
      this.tx[i] = shape.x[at] ?? 0;
      this.ty[i] = shape.y[at] ?? 0;
    }
  }
}
