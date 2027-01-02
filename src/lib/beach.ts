export interface Parasol {
  x: number;
  row: number;
  size: number;
  open: number;
  wants: number;
  ribs: number;
  towel: -1 | 0 | 1;
}

interface Walker {
  near: number;
  way: 1 | -1;
  pace: number;
  size: number;
  off: number;
  stride: number;
  joy: number;
  dress: boolean;
}

type Paint = (x: number, y: number) => number;

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const fract = (value: number) => value - Math.floor(value);
const speck = (seed: number) => fract(Math.sin(seed * 91.7 + 17.3) * 24634.6345);

const SAND = 0.34;
const REACH = 0.62;
const NOTHING = -1;

export class Beach {
  readonly parasols: Parasol[] = [];
  readonly walkers: Walker[] = [];
  readonly swimmers: { x: number; near: number; beat: number }[] = [];
  readonly dog: { x: number; row: number; way: 1 | -1; pace: number; carries: boolean; joy: number };
  readonly ball: { x: number; row: number; z: number; flight: number; fromX: number; fromRow: number; toX: number; toRow: number };
  readonly kite: { x: number; y: number; homeX: number; homeY: number; vx: number; vy: number; held: boolean; spin: number };
  private readonly kid: { x: number; row: number };
  private readonly den: { x: number; row: number };
  private readonly wet: Float32Array;
  private readonly mark: Float32Array;
  private readonly sand: Float32Array;
  private readonly columns: number;
  private readonly rows: number;
  private readonly horizon: number;
  private readonly seaRows: number;
  private readonly person: number;
  private fetching = false;
  private time = 0;

  constructor(columns: number, rows: number, horizon: number, unit: number, kite: { x: number; y: number }) {
    this.columns = columns;
    this.rows = rows;
    this.horizon = horizon;
    this.seaRows = Math.max(1, rows - horizon);
    this.person = 31 * unit;
    const size = columns * this.seaRows;
    this.wet = new Float32Array(size);
    this.mark = new Float32Array(size);
    this.sand = new Float32Array(size);
    for (let j = 0; j < this.seaRows; j++) {
      const near = (j + 0.5) / this.seaRows;
      for (let i = 0; i < columns; i++) {
        const dune = Math.sin(j * (0.9 - 0.5 * near) + Math.sin(i * 0.045 + j * 0.11) * 2.2);
        this.sand[j * columns + i] = 0.02 + 0.07 * smooth(0.55, 1, dune) + 0.3 * smooth(0.965, 1, speck(i * 3.1 + j * 57.7));
      }
    }
    const spot = (along: number, near: number) => {
      const from = this.rest(near);
      return { x: from + along * (columns - from), row: horizon + near * this.seaRows };
    };
    const small = columns < 150;
    const crowd: readonly (readonly [number, number, number, -1 | 0 | 1])[] = small
      ? [[0.34, 0.13, 4, 0], [0.9, 0.36, 5, 0], [0.5, 0.56, 6, 0]]
      : [[0.42, 0.12, 4, 0], [0.9, 0.19, 4, 0], [0.66, 0.31, 5, 0], [0.93, 0.55, 6, -1], [0.53, 0.68, 7, 1]];
    for (const [along, near, ribs, towel] of crowd) {
      this.parasols.push({ ...spot(along, near), size: this.scale(near), open: 1, wants: 1, ribs, towel });
    }
    this.walkers.push(
      { near: 0.3, way: 1, pace: 0.02, size: 1, off: 0.1, stride: 0, joy: 0, dress: true },
      { near: 0.325, way: 1, pace: 0.02, size: 0.62, off: 0.24, stride: 1.4, joy: 0, dress: false },
      { near: 0.66, way: -1, pace: 0.028, size: 1, off: 0.02, stride: 0.7, joy: 0, dress: false },
    );
    if (small) this.walkers.splice(1);
    for (const [x, near] of [[0.5, 0.2], [0.56, 0.24], [0.3, 0.5]] as const) {
      this.swimmers.push({ x: columns * x, near, beat: x * 40 });
    }
    this.kid = spot(0.05, small ? 0.5 : 0.52);
    this.den = small ? spot(0.72, 0.9) : spot(0.24, 0.84);
    this.dog = { ...this.den, way: -1, pace: 0, carries: false, joy: 0 };
    const ball = small ? spot(0.57, 0.95) : spot(0.15, 0.87);
    this.ball = { ...ball, z: 0, flight: 1, fromX: ball.x, fromRow: ball.row, toX: ball.x, toRow: ball.row };
    this.kite = { x: kite.x, y: kite.y, homeX: kite.x, homeY: kite.y, vx: 0, vy: 0, held: false, spin: 0 };
  }

  private scale(near: number): number {
    return this.person * (0.26 + 0.74 * near);
  }

  private nearOf(row: number): number {
    return clamp((row - this.horizon) / this.seaRows);
  }

  rest(near: number): number {
    return this.columns * (SAND + REACH * (1 - near) ** 1.6) + Math.sin(near * 7.5) * this.columns * 0.012;
  }

  edge(near: number): number {
    const surge = Math.sin(this.time * 0.62 - near * 1.7) + 0.35 * Math.sin(this.time * 1.07 + near * 4.1);
    return this.rest(near) + surge * this.columns * 0.02 * (0.18 + near);
  }

  isSand(x: number, y: number): boolean {
    return y >= this.horizon && x > this.edge(this.nearOf(y));
  }

  parasolAt(x: number, y: number): Parasol | null {
    for (let i = this.parasols.length - 1; i >= 0; i--) {
      const one = this.parasols[i];
      const half = Math.max(3.5, one.size * (0.2 + 0.5 * one.open));
      if (Math.abs(x - one.x) < half && y < one.row && y > one.row - one.size * 1.3) return one;
    }
    return null;
  }

  walkerAt(x: number, y: number): Walker | null {
    return (
      this.walkers.find((one) => {
        const size = this.scale(one.near) * one.size;
        const foot = this.horizon + one.near * this.seaRows;
        return Math.abs(x - this.stand(one)) < Math.max(3, size * 0.28) && y < foot + 1 && y > foot - size * 1.1;
      }) ?? null
    );
  }

  dogAt(x: number, y: number): boolean {
    const reach = Math.max(4.5, this.scale(this.nearOf(this.dog.row)) * 0.42);
    return Math.hypot(x - this.dog.x, y - this.dog.row + reach * 0.5) < reach;
  }

  kiteAt(x: number, y: number): boolean {
    return Math.hypot(x - this.kite.x, y - this.kite.y) < Math.max(6, this.person * 0.42);
  }

  throwTo(x: number, y: number): void {
    const { ball, dog } = this;
    ball.fromX = ball.x;
    ball.fromRow = ball.row;
    ball.toX = clamp(x, 2, this.columns - 3);
    ball.toRow = clamp(y, this.horizon + 2, this.rows - 2);
    ball.flight = 0;
    dog.carries = false;
    this.fetching = true;
  }

  scratch(ax: number, ay: number, bx: number, by: number): void {
    const long = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1));
    for (let i = 0; i <= long; i++) {
      const x = Math.round(ax + ((bx - ax) * i) / long);
      const y = Math.round(ay + ((by - ay) * i) / long);
      if (!this.isSand(x, y) || y >= this.rows || x >= this.columns) continue;
      const at = (y - this.horizon) * this.columns + x;
      this.mark[at] = 1;
      if (x + 1 < this.columns) this.mark[at + 1] = Math.max(this.mark[at + 1], 0.75);
    }
  }

  marks(): number {
    return this.mark.reduce((sum, mark) => sum + (mark > 0.05 ? 1 : 0), 0);
  }

  private stand(walker: Walker): number {
    return this.rest(walker.near) + this.columns * (0.035 + walker.off * 0.12);
  }

  step(dt: number): void {
    this.time += dt;
    const { columns, seaRows, wet, mark, dog, ball, kite } = this;
    const dry = Math.exp(-0.42 * dt);
    const age = dt / 26;
    for (let j = 0; j < seaRows; j++) {
      const edge = this.edge((j + 0.5) / seaRows);
      for (let i = 0; i < columns; i++) {
        const at = j * columns + i;
        if (i <= edge) {
          wet[at] = 1;
          mark[at] = Math.max(0, mark[at] - dt * 2.5);
        } else {
          if (wet[at] > 0) wet[at] *= dry;
          if (mark[at] > 0) mark[at] = Math.max(0, mark[at] - age);
        }
      }
    }
    for (const one of this.parasols) one.open += (one.wants - one.open) * Math.min(1, dt * 6);
    for (const one of this.walkers) {
      one.joy = Math.max(0, one.joy - dt);
      if (one.joy > 0) continue;
      one.near += one.way * one.pace * dt;
      if (one.near > 0.72) one.way = -1;
      if (one.near < 0.16) one.way = 1;
      one.stride += dt * 5.5;
    }
    for (const one of this.swimmers) one.beat += dt;

    if (ball.flight < 1) {
      ball.flight = Math.min(1, ball.flight + dt / 0.95);
      const t = ball.flight;
      ball.x = ball.fromX + (ball.toX - ball.fromX) * t;
      ball.row = ball.fromRow + (ball.toRow - ball.fromRow) * t;
      ball.z = Math.sin(Math.PI * t) * this.person * 1.1;
    }
    dog.joy = Math.max(0, dog.joy - dt);
    const goal = this.fetching && !dog.carries ? { x: ball.toX, row: ball.toRow } : this.den;
    const dx = goal.x - dog.x;
    const dy = (goal.row - dog.row) * 2;
    const far = Math.hypot(dx, dy);
    const speed = this.scale(this.nearOf(dog.row)) * (this.fetching ? 3.6 : 1.2);
    if (far > 1.5) {
      const go = Math.min(far, speed * dt);
      dog.x += (dx / far) * go;
      dog.row += ((dy / far) * go) / 2;
      if (Math.abs(dx) > 1) dog.way = dx > 0 ? 1 : -1;
      dog.pace = Math.min(1, dog.pace + dt * 5);
    } else {
      dog.pace = Math.max(0, dog.pace - dt * 6);
      if (this.fetching && ball.flight >= 1) {
        if (dog.carries) {
          this.fetching = false;
          dog.carries = false;
          dog.joy = 1.6;
          dog.way = -1;
        } else dog.carries = true;
      }
    }
    if (dog.carries) {
      ball.x = dog.x + dog.way * this.scale(this.nearOf(dog.row)) * 0.36;
      ball.row = dog.row;
      ball.z = this.scale(this.nearOf(dog.row)) * 0.26;
    } else if (ball.flight >= 1) ball.z = Math.max(0, ball.z - dt * 30);

    kite.spin = Math.max(0, kite.spin - dt);
    if (!kite.held) {
      const swing = kite.spin > 0 ? this.person * 0.9 : 0;
      const turn = kite.spin * Math.PI * 2;
      const toX = kite.homeX + Math.sin(this.time * 0.5) * 7 + Math.sin(turn) * swing;
      const toY = kite.homeY + Math.sin(this.time * 0.83) * 3.5 + (1 - Math.cos(turn)) * swing;
      kite.vx += ((toX - kite.x) * 9 - kite.vx * 4) * dt;
      kite.vy += ((toY - kite.y) * 9 - kite.vy * 4) * dt;
      kite.x += kite.vx * dt;
      kite.y += kite.vy * dt;
    }
  }

  printSand(tone: Float32Array): void {
    const { columns, seaRows, horizon, wet, mark, sand, time } = this;
    for (let j = 0; j < seaRows; j++) {
      const near = (j + 0.5) / seaRows;
      const edge = this.edge(near);
      const lace = Math.sin(j * 0.9 + time * 0.8) * 0.7 * (0.3 + near);
      const gap = 5 + 24 * near;
      const roll = fract(time * 0.11);
      for (let i = Math.max(0, Math.floor(edge - gap * 2.4)); i < columns; i++) {
        const at = j * columns + i;
        const cell = (horizon + j) * columns + i;
        const out = edge + lace - i;
        if (out > 0) {
          const foam = 1.2 + 3.4 * near;
          if (out < foam) {
            tone[cell] = 0.02;
            continue;
          }
          if (out < foam + 1 + near) {
            tone[cell] = 0.72;
            continue;
          }
          for (let k = 0; k < 2; k++) {
            const crest = gap * (k + 1 - roll) + Math.sin(j * 0.34 + k * 2 + time * 0.3) * 2.4 * near;
            const off = out - crest;
            const loud = k === 0 ? 1 : 1 - 0.7 * (1 - roll);
            if (off > -1.4 * near - 0.7 && off <= 0.6) tone[cell] *= 1 - 0.92 * loud;
            else if (off > 0.6 && off < 1.6 + 1.6 * near) tone[cell] = Math.max(tone[cell], 0.8 * loud);
          }
          continue;
        }
        tone[cell] = clamp(sand[at] + 0.34 * wet[at] ** 1.4 + mark[at] * 0.85);
      }
    }
  }

  private shape(
    tone: Float32Array,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    paint: Paint,
  ): void {
    for (let row = Math.max(0, Math.floor(y0)); row <= Math.min(this.rows - 1, Math.ceil(y1)); row++) {
      for (let column = Math.max(0, Math.floor(x0)); column <= Math.min(this.columns - 1, Math.ceil(x1)); column++) {
        const ink = paint(column, row);
        if (ink >= 0) tone[row * this.columns + column] = ink;
      }
    }
  }

  private limb(tone: Float32Array, ax: number, ay: number, bx: number, by: number, wide: number, ink = 1): void {
    const half = Math.max(0.5, wide / 2);
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy || 1;
    this.shape(
      tone,
      Math.min(ax, bx) - half,
      Math.min(ay, by) - half,
      Math.max(ax, bx) + half,
      Math.max(ay, by) + half,
      (x, y) => {
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / long);
        return Math.hypot(x - ax - dx * t, y - ay - dy * t) <= half ? ink : NOTHING;
      },
    );
  }

  private disc(tone: Float32Array, cx: number, cy: number, rx: number, ry: number, ink: number): void {
    this.shape(tone, cx - rx, cy - ry, cx + rx, cy + ry, (x, y) =>
      ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 ? ink : NOTHING,
    );
  }

  printLife(tone: Float32Array): void {
    for (const one of this.swimmers) this.printSwimmer(tone, one);
    const cast: { row: number; print: () => void }[] = [
      ...this.parasols.map((one) => ({ row: one.row, print: () => this.printParasol(tone, one) })),
      ...this.walkers.map((one) => ({
        row: this.horizon + one.near * this.seaRows,
        print: () => {
          const swing = one.joy > 0 ? 0 : Math.sin(one.stride);
          const foot = this.horizon + one.near * this.seaRows - Math.abs(Math.sin(one.joy * 9)) * (one.joy > 0 ? 3 : 0);
          this.printPerson(tone, this.stand(one), foot, this.scale(one.near) * one.size, swing, one.joy > 0 ? 2 : 0, one.dress);
        },
      })),
      {
        row: this.kid.row,
        print: () => this.printPerson(tone, this.kid.x, this.kid.row, this.scale(this.nearOf(this.kid.row)) * 0.72, 0.3, 1, false),
      },
      { row: this.dog.row, print: () => this.printDog(tone) },
      { row: this.ball.row + 0.1, print: () => this.printBall(tone) },
    ];
    cast.sort((a, b) => a.row - b.row);
    for (const one of cast) one.print();
    this.printKite(tone);
  }

  private printSwimmer(tone: Float32Array, one: { x: number; near: number; beat: number }): void {
    const size = this.scale(one.near);
    const foot = this.horizon + one.near * this.seaRows + Math.sin(one.beat * 1.6) * 0.7;
    const x = one.x + Math.sin(one.beat * 0.16) * 9;
    this.disc(tone, x, foot + 0.6, size * 0.34, size * 0.07, 0.03);
    this.disc(tone, x, foot - size * 0.1, Math.max(1, size * 0.1), Math.max(1, size * 0.11), 1);
    const reach = Math.sin(one.beat * 2.4);
    this.limb(tone, x, foot, x + size * 0.24 * reach, foot - size * 0.14 * Math.abs(reach), size * 0.06);
  }

  private printPerson(tone: Float32Array, x: number, foot: number, size: number, swing: number, arms: 0 | 1 | 2, dress: boolean): void {
    const wide = Math.max(1, size * 0.11);
    const hip = foot - size * 0.44;
    const neck = foot - size * 0.8;
    this.disc(tone, x + size * 0.14, foot + 0.4, size * 0.3, Math.max(0.7, size * 0.045), 0.3);
    for (const side of [-1, 1]) this.limb(tone, x, hip, x + side * swing * size * 0.15 + side * size * 0.03, foot, wide * 0.85);
    if (dress) {
      this.shape(tone, x - size * 0.2, neck, x + size * 0.2, hip + size * 0.16, (px, py) => {
        const t = (py - neck) / (hip + size * 0.16 - neck);
        if (t < 0 || t > 1 || Math.abs(px - x) > size * (0.07 + 0.11 * t)) return NOTHING;
        return Math.round(py) % 2 ? 0.95 : 0.25;
      });
    } else this.limb(tone, x, neck + size * 0.05, x, hip, wide * 1.7);
    const shoulder = neck + size * 0.06;
    if (arms === 2) for (const side of [-1, 1]) this.limb(tone, x, shoulder, x + side * size * 0.24, neck - size * 0.22, wide * 0.6);
    else if (arms === 1) this.limb(tone, x, shoulder, x - size * 0.2, neck - size * 0.16, wide * 0.6);
    else for (const side of [-1, 1]) this.limb(tone, x, shoulder, x - side * swing * size * 0.14 + side * size * 0.07, hip, wide * 0.6);
    const head = Math.max(1, size * 0.1);
    this.disc(tone, x, neck - head * 0.95, head, head * 1.1, 1);
  }

  private printParasol(tone: Float32Array, one: Parasol): void {
    const { x, row, size, open, ribs, towel } = one;
    const top = row - size * 1.16;
    const half = size * (0.09 + 0.55 * open);
    const drop = size * (0.7 - 0.2 * open);
    this.disc(tone, x + size * 0.34, row + 0.5, half * 1.05, Math.max(0.8, size * 0.1), 0.34);
    if (towel !== 0) {
      const from = x + towel * size * 0.28;
      const long = size * 0.95;
      const deep = Math.max(1.5, size * 0.17);
      this.shape(tone, Math.min(from, from + towel * long), row - deep, Math.max(from, from + towel * long), row + deep, (px, py) => {
        const along = (px - from) * towel + (py - row) * 0.5;
        if (along < 0 || along > long) return NOTHING;
        if (Math.abs(py - row) > deep - 0.5 || along < 1 || along > long - 1) return 0.85;
        return 0.06;
      });
      this.limb(tone, from + towel * long * 0.24, row - deep * 0.25, from + towel * long * 0.84, row - deep * 0.1, size * 0.13);
      this.disc(tone, from + towel * long * 0.12, row - deep * 0.35, Math.max(1, size * 0.09), Math.max(1, size * 0.09), 1);
    }
    this.limb(tone, x, top, x, row, Math.max(1, size * 0.05));
    this.shape(tone, x - half, top, x + half, top + drop, (px, py) => {
      const u = (px - x) / half;
      const v = (py - top) / drop;
      if (Math.abs(u) > 1 || v < 0) return NOTHING;
      const dome = open > 0.35 ? 1 - Math.sqrt(1 - u * u) * 0.98 : Math.abs(u);
      const along = ((Math.asin(u) / Math.PI + 0.5) * ribs) % 1;
      const hem = 1 - 0.16 * Math.sin(Math.PI * along) * open;
      if (v < dome * 0.92 || v > hem) return NOTHING;
      const rib = Math.floor((Math.asin(u) / Math.PI + 0.5) * ribs);
      const rim = v < dome * 0.92 + 1.1 / drop || v > hem - 1.1 / drop || Math.abs(u) > 1 - 0.9 / half;
      return rim || rib % 2 === 0 ? 1 : 0.04;
    });
    this.limb(tone, x, top - Math.max(1, size * 0.07), x, top, 1);
  }

  private printDog(tone: Float32Array): void {
    const { dog, time } = this;
    const size = this.scale(this.nearOf(dog.row)) * 0.62;
    const hop = dog.joy > 0 ? Math.abs(Math.sin(dog.joy * 8)) * size * 0.3 : Math.abs(Math.sin(time * 13)) * dog.pace * size * 0.1;
    const foot = dog.row - hop;
    const belly = foot - size * 0.38;
    const { x, way } = dog;
    this.disc(tone, x, dog.row + 0.5, size * 0.55, Math.max(0.7, size * 0.07), 0.32);
    for (const [at, phase] of [[-0.32, 0], [-0.24, 2.4], [0.24, 3.1], [0.32, 0.8]] as const) {
      const swing = Math.sin(time * 15 + phase) * 0.24 * dog.pace;
      this.limb(tone, x + way * at * size, belly, x + way * (at + swing) * size, foot, Math.max(1, size * 0.09));
    }
    this.limb(tone, x - way * size * 0.3, belly - size * 0.06, x + way * size * 0.3, belly - size * 0.08, size * 0.27);
    this.limb(tone, x + way * size * 0.3, belly - size * 0.1, x + way * size * 0.46, belly - size * 0.34, size * 0.17);
    this.disc(tone, x + way * size * 0.5, belly - size * 0.38, size * 0.15, size * 0.13, 1);
    this.limb(tone, x + way * size * 0.52, belly - size * 0.35, x + way * size * 0.74, belly - size * 0.31, size * 0.1);
    this.limb(tone, x + way * size * 0.42, belly - size * 0.46, x + way * size * 0.38, belly - size * 0.3, size * 0.09);
    const wag = Math.sin(time * (dog.joy > 0 ? 22 : 9)) * 0.14;
    this.limb(tone, x - way * size * 0.4, belly - size * 0.12, x - way * size * (0.62 + wag * 0.4), belly - size * (0.42 + wag), Math.max(1, size * 0.07));
  }

  private printBall(tone: Float32Array): void {
    const { ball } = this;
    const size = Math.max(1.7, this.scale(this.nearOf(ball.row)) * 0.13);
    if (!this.dog.carries) this.disc(tone, ball.x + 1, ball.row + 0.5, size * 1.1, Math.max(0.7, size * 0.35), 0.35);
    const y = ball.row - size - ball.z;
    const turn = ball.x * 0.3;
    this.shape(tone, ball.x - size, y - size, ball.x + size, y + size, (px, py) => {
      const far = Math.hypot(px - ball.x, py - y) / size;
      if (far > 1) return NOTHING;
      if (far > 1 - 0.9 / size) return 1;
      return Math.sin(Math.atan2(py - y, px - ball.x) * 3 + turn) > 0 ? 0.9 : 0.03;
    });
  }

  private printKite(tone: Float32Array): void {
    const { kite, kid, time, person } = this;
    const size = person * 0.36;
    const grown = this.scale(this.nearOf(kid.row)) * 0.72;
    const fromX = kid.x - grown * 0.2;
    const fromY = kid.row - grown * 0.97;
    const long = Math.ceil(Math.hypot(kite.x - fromX, kite.y - fromY));
    for (let i = 2; i < long; i += 2) {
      const t = i / long;
      const x = Math.round(fromX + (kite.x - fromX) * t);
      const y = Math.round(fromY + (kite.y - fromY) * t + Math.sin(Math.PI * t) * long * 0.07);
      if (x >= 0 && y >= 0 && x < this.columns && y < this.rows) tone[y * this.columns + x] = Math.max(0.75, tone[y * this.columns + x]);
    }
    const lean = clamp((kite.x - kid.x) * 0.006 + kite.vx * 0.012, -0.6, 0.6);
    const cos = Math.cos(lean);
    const sin = Math.sin(lean);
    this.shape(tone, kite.x - size * 1.5, kite.y - size * 1.5, kite.x + size * 1.5, kite.y + size * 1.5, (px, py) => {
      const x = ((px - kite.x) * cos + (py - kite.y) * sin) / size;
      const y = ((py - kite.y) * cos - (px - kite.x) * sin) / size;
      const edge = Math.abs(x) / 0.78 + (y < -0.25 ? (-0.25 - y) / 0.8 : (y + 0.25) / 1.35);
      if (edge > 1) return NOTHING;
      if (edge > 1 - 1.2 / size) return 1;
      return Math.abs(x) * size < 0.6 || Math.abs(y + 0.25) * size < 0.6 ? 0.02 : 0.9;
    });
    let x = kite.x - sin * size * 1.15;
    let y = kite.y + cos * size * 1.15;
    for (let i = 0; i < 9; i++) {
      const nextX = x + Math.sin(time * 2.6 - i * 0.7) * 1.1 - kite.vx * 0.02 - 0.5;
      const nextY = y + size * 0.27;
      this.limb(tone, x, y, nextX, nextY, 1, 0.8);
      if (i % 3 === 2) this.limb(tone, nextX - 1.4, nextY, nextX + 1.4, nextY, 1);
      x = nextX;
      y = nextY;
    }
  }
}
