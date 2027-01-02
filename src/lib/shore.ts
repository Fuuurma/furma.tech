import { Beach } from "./beach.ts";
import { printSkyline, type Skyline } from "./sitges.ts";

type Point = readonly [number, number];

export interface ShoreOptions {
  columns: number;
  rows: number;
  horizon: number;
  night: boolean;
  church: { x: number; height: number };
  body: { x: number; y: number; radius: number };
  fleet?: number;
  risen?: boolean;
  roam?: { left: number; top: number; foot: number };
  beach?: { kite: { x: number; y: number } };
}

export type ShoreTouch = "sand" | "parasol" | "walker" | "dog" | "kite" | "sea" | "boat" | "body" | "bell" | "town" | "sky";

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const scatter = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

const GRAIN = Float32Array.from({ length: 128 * 128 }, (_, i) => scatter(i * 1.37 + (i >> 7) * 57.31));

function grain(x: number, y: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const fx = x - column;
  const fy = y - row;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (i: number, j: number) => GRAIN[((j & 127) << 7) | (i & 127)];
  const top = at(column, row) + (at(column + 1, row) - at(column, row)) * sx;
  const foot = at(column, row + 1) + (at(column + 1, row + 1) - at(column, row + 1)) * sx;
  return top + (foot - top) * sy;
}

interface Star { x: number; y: number; bright: number; pace: number; seen: number }
interface Puff { dx: number; dy: number; rx: number; ry: number; ox: number; oy: number; vx: number; vy: number }
interface Cloud { x: number; y: number; pace: number; wide: number; puffs: Puff[] }
interface Boat {
  x: number;
  depth: number;
  size: number;
  heading: 1 | -1;
  pace: number;
  gust: number;
  tilt: number;
  lift: number;
  kind: "sloop" | "lateen";
  held: boolean;
}
interface Gull { x: number; y: number; vx: number; vy: number; beat: number; stays: boolean }
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number }
interface Rocket { x: number; y: number; vy: number; top: number }
interface Leap { x: number; row: number; age: number; way: 1 | -1; size: number }
interface Meteor { x: number; y: number; vx: number; vy: number; age: number }

const SLOOP = {
  hull: [[-0.44, 0.02], [0.52, 0.06], [0.36, -0.13], [-0.36, -0.13]],
  main: [[-0.02, 0.1], [0, 1.06], [-0.14, 0.72], [-0.34, 0.34], [-0.44, 0.11]],
  jib: [[0.05, 0.11], [0.05, 0.9], [0.24, 0.5], [0.46, 0.12]],
} as const;
const LATEEN = {
  hull: [[-0.56, 0.1], [-0.4, 0.02], [0.38, 0.02], [0.6, 0.14], [0.4, -0.13], [-0.38, -0.13]],
  main: [[0.5, 0.12], [0.16, 0.62], [-0.2, 1.02], [-0.3, 0.6], [-0.42, 0.16]],
  jib: [],
} as const;

const DOLPHIN = [0.4, 0.75, 1, 1.15, 1.2, 1.1, 0.95, 0.75, 0.55, 0.4, 0.3];
const FESTA = 3;
const LEAP_EVERY = 3;
const LEAP_SECONDS = 1.15;
const RIPPLE_STEP = 1 / 60;
const RING_SPEED = 62;

function inside(points: readonly Point[], x: number, y: number): boolean {
  let within = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
  }
  return within;
}

interface Perched {
  spot: number;
  x: number;
  y: number;
  down: number;
  beat: number;
  way: 1 | -1;
}

export class Shore {
  readonly columns: number;
  readonly rows: number;
  readonly horizon: number;
  readonly night: boolean;
  readonly tone: Float32Array;
  readonly town: Skyline;
  readonly body: { x: number; y: number; radius: number; homeX: number; homeY: number; vx: number; vy: number; held: boolean; setting: boolean };
  readonly boats: Boat[] = [];
  readonly gulls: Gull[] = [];
  readonly stars: Star[] = [];
  readonly clouds: Cloud[] = [];
  readonly leaps: Leap[] = [];
  readonly sparks: Spark[] = [];
  readonly rockets: Rocket[] = [];
  readonly meteors: Meteor[] = [];
  readonly rings: number[] = [];
  readonly windows: { cell: number; lit: boolean; glow: number; wall: number; rest: number }[];
  readonly beach: Beach | null;
  private readonly roam: { left: number; top: number; foot: number };
  readonly perched: Perched[] = [];
  perches: { x: number; y: number }[] = [];
  hand: { x: number; y: number } | null = null;
  time = 0;
  tolls = 0;

  private readonly seaRows: number;
  private readonly landTone: Float32Array;
  private water: Float32Array;
  private before: Float32Array;
  private owed = 0;
  private strikes = 0;
  private swing = 0;
  private nextLight = 3;
  private nextBird = 2.5;
  private seed = 1;

  constructor(options: ShoreOptions) {
    const { columns, rows, horizon, night, church, body } = options;
    this.columns = columns;
    this.rows = rows;
    this.horizon = horizon;
    this.night = night;
    this.seaRows = Math.max(1, rows - horizon);
    this.tone = new Float32Array(columns * rows);
    this.water = new Float32Array(columns * this.seaRows);
    this.before = new Float32Array(columns * this.seaRows);
    this.town = printSkyline({
      view: night ? "night" : "sunset",
      columns,
      rows,
      horizon,
      x: church.x,
      height: church.height,
    });
    this.landTone = this.town.tone;
    this.windows = this.town.windows.map((pane) => ({
      cell: pane.cell,
      wall: pane.wall,
      lit: pane.lit,
      glow: pane.lit ? 1 : 0,
      rest: 0,
    }));
    this.body = {
      x: body.x,
      y: options.risen ? body.y : horizon + body.radius * 1.3,
      radius: body.radius,
      homeX: body.x,
      homeY: body.y,
      vx: 0,
      vy: 0,
      held: false,
      setting: false,
    };
    const unit = Math.sqrt(columns * rows) / 220;
    this.beach = options.beach ? new Beach(columns, rows, horizon, unit, options.beach.kite) : null;
    this.roam = options.roam ?? { left: -6, top: 4, foot: horizon * 0.7 };
    this.fill(options.fleet ?? 3);
  }

  private chance(): number {
    this.seed += 1;
    return scatter(this.seed * 3.7);
  }

  private fill(fleet: number): void {
    const { columns, horizon, night } = this;
    const unit = Math.sqrt(columns * this.rows) / 220;
    if (night) {
      const count = Math.round((columns * horizon) / 260);
      for (let i = 0; i < count; i++) {
        this.stars.push({
          x: Math.floor(scatter(i + 3) * columns),
          y: Math.floor(scatter(i * 7 + 91) ** 1.25 * horizon * 0.94),
          bright: 0.3 + 0.7 * scatter(i * 13 + 5) ** 2,
          pace: 0.6 + 2 * scatter(i * 17 + 2),
          seen: 0,
        });
      }
    }
    const sky = night ? 3 : 6;
    for (let i = 0; i < sky; i++) {
      const size = (night ? 10 : 15) * unit * (0.7 + 0.7 * scatter(i + 21));
      const puffs: Puff[] = [];
      const many = 5 + Math.floor(3 * scatter(i + 50));
      for (let j = 0; j < many; j++) {
        const along = (j / (many - 1)) * 2 - 1;
        const body = 1 - along * along * 0.75;
        puffs.push({
          dx: along * size * 1.8,
          dy: -body * size * 0.62 * (0.35 + 1.1 * scatter(i * 9 + j)),
          rx: size * (0.55 + 0.5 * body),
          ry: size * (0.24 + 0.5 * body * (0.6 + 0.7 * scatter(i * 4 + j * 3))),
          ox: 0,
          oy: 0,
          vx: 0,
          vy: 0,
        });
      }
      this.clouds.push({
        x: columns * ((i + 0.3 + 0.5 * scatter(i + 8)) / sky),
        y: horizon * (0.16 + 0.5 * scatter(i * 5 + 3)),
        pace: 0.7 + 0.9 * scatter(i + 77),
        wide: size * 4,
        puffs,
      });
    }
    const plans = [
      { depth: 0.3, size: 24, pace: 1.7, kind: "lateen", at: 0.36 },
      { depth: 0.05, size: 10, pace: 0.8, kind: "sloop", at: 0.47 },
      { depth: 0.62, size: 36, pace: -2.1, kind: "sloop", at: 0.86 },
    ] as const;
    for (const plan of plans.slice(0, fleet)) {
      this.boats.push({
        x: columns * (this.beach && plan.at > 0.5 ? 0.1 : plan.at),
        depth: plan.depth,
        size: Math.max(11, plan.size * unit),
        heading: plan.pace < 0 ? -1 : 1,
        pace: Math.abs(plan.pace),
        gust: 0,
        tilt: 0,
        lift: 0,
        kind: plan.kind,
        held: false,
      });
    }
    if (!night) for (let i = 0; i < 4; i++) {
        const { left, top, foot } = this.roam;
        this.release(left + (columns - left) * (0.12 + 0.22 * i), top + (foot - top) * (0.25 + 0.2 * (i % 3)), true);
      }
  }

  private release(x: number, y: number, stays: boolean): void {
    const way = this.chance() > 0.5 ? 1 : -1;
    this.gulls.push({
      x,
      y,
      vx: way * (stays ? 5 + 4 * this.chance() : 16 + 18 * this.chance()),
      vy: stays ? 0 : -8 - 14 * this.chance(),
      beat: this.chance() * 6,
      stays,
    });
  }

  touches(x: number, y: number): ShoreTouch {
    const { body, horizon, town, columns, beach } = this;
    if (beach?.kiteAt(x, y)) return "kite";
    if (beach?.dogAt(x, y)) return "dog";
    if (beach?.walkerAt(x, y)) return "walker";
    if (beach?.parasolAt(x, y)) return "parasol";
    if (beach?.isSand(x, y)) return "sand";
    if (this.boatAt(x, y)) return "boat";
    if (Math.hypot(x - body.x, y - body.y) < Math.max(body.radius * 1.15, 6) && y < horizon + 2) return "body";
    const bell = town.belfry;
    if (x > bell.x - 2 && x < bell.x + bell.width + 2 && y > bell.y - bell.height && y < horizon) return "bell";
    if (y >= horizon) return "sea";
    const cell = Math.floor(y) * columns + Math.floor(x);
    return (town.cover[cell] ?? 0) > 0.5 ? "town" : "sky";
  }

  boatAt(x: number, y: number): Boat | null {
    for (let i = this.boats.length - 1; i >= 0; i--) {
      const boat = this.boats[i];
      const foot = this.keel(boat);
      const reach = Math.max(boat.size * 0.5, 5);
      if (Math.abs(x - boat.x) < reach && y > foot - boat.size * 1.05 && y < foot + Math.max(3, boat.size * 0.16)) return boat;
    }
    return null;
  }

  private keel(boat: Boat): number {
    return this.horizon + boat.depth * this.seaRows + 1 - boat.lift;
  }

  disturb(x: number, y: number, force: number, radius: number): void {
    const { columns, seaRows, water } = this;
    const row = y - this.horizon;
    const flat = 0.45;
    for (let j = Math.max(0, Math.floor(row - radius * flat)); j <= Math.min(seaRows - 1, row + radius * flat); j++) {
      for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(columns - 1, x + radius); i++) {
        const far = Math.hypot(i - x, (j - row) / flat) / radius;
        if (far < 1) water[j * columns + i] += force * (0.5 + 0.5 * Math.cos(Math.PI * far));
      }
    }
  }

  splash(x: number, y: number): void {
    this.disturb(x, y, -3.4, 3.2);
    for (let i = 0; i < 12; i++) {
      this.sparks.push({
        x,
        y: y - 0.5,
        vx: (this.chance() - 0.5) * 26,
        vy: -14 - 20 * this.chance(),
        age: 0,
        life: 0.5 + 0.35 * this.chance(),
      });
    }
    this.strikes += 1;
    if (this.strikes % LEAP_EVERY === 0) this.leap(x, y);
  }

  leap(x: number, y: number): void {
    const way = x < this.columns / 2 ? 1 : -1;
    const near = 0.45 + 0.55 * clamp((y - this.horizon) / this.seaRows);
    for (let i = 0; i < 2; i++) {
      this.leaps.push({
        x: x + way * (8 - i * 13) * near,
        row: Math.min(this.rows - 3, y + i * 2.5),
        age: -0.1 - i * 0.22,
        way,
        size: near,
      });
    }
  }

  blow(boat: Boat): void {
    boat.gust = 1;
    this.disturb(boat.x - boat.heading * boat.size * 0.4, this.keel(boat), -1, boat.size * 0.35);
  }

  shoot(x: number, y: number): void {
    const way = x > this.columns * 0.5 ? -1 : 1;
    this.meteors.push({ x, y, vx: way * (70 + 30 * this.chance()), vy: 22 + 14 * this.chance(), age: 0 });
  }

  flock(x: number, y: number): void {
    for (let i = 0; i < 5; i++) this.release(x + (i - 2) * 3, y + Math.abs(i - 2) * 1.6, false);
  }

  toll(): number {
    const { belfry } = this.town;
    this.tolls += 1;
    this.swing = 1;
    this.rings.push(0, -0.28, -0.56);
    for (let i = 0; i < (this.night ? 3 : 7); i++) {
      this.release(belfry.x + belfry.width * this.chance(), belfry.y + belfry.height * this.chance(), false);
    }
    if (this.tolls % FESTA === 0) this.celebrate();
    return this.tolls;
  }

  celebrate(): void {
    const { belfry } = this.town;
    const middle = belfry.x + belfry.width / 2;
    const spread = this.columns * 0.17;
    for (let i = 0; i < 9; i++) {
      this.rockets.push({
        x: clamp(middle + (this.chance() * 2 - 1.3) * spread, 8, this.columns - 8),
        y: this.horizon + i * 17,
        vy: -62 - 10 * this.chance(),
        top: Math.max(6, belfry.y - 4 - 26 * this.chance()),
      });
    }
  }

  private burst(x: number, y: number): void {
    const many = 64;
    const power = (24 + 15 * this.chance()) * clamp(this.columns / 190, 0.55);
    for (let i = 0; i < many; i++) {
      const turn = (i / many) * Math.PI * 2;
      const reach = power * (0.35 + 0.75 * Math.sqrt(this.chance()));
      this.sparks.push({
        x,
        y,
        vx: Math.cos(turn) * reach,
        vy: Math.sin(turn) * reach,
        age: 0,
        life: 1.3 + 0.7 * this.chance(),
      });
    }
  }

  step(dt: number): void {
    this.time += dt;
    this.ripple(dt);
    this.stepBody(dt);
    this.stepSky(dt);
    this.stepBoats(dt);
    this.stepTown(dt);
    this.beach?.step(dt);
    this.stepPerched(dt);
    for (let i = this.leaps.length - 1; i >= 0; i--) {
      const leap = this.leaps[i];
      const was = leap.age;
      leap.age += dt;
      if (was < 0 && leap.age >= 0) this.disturb(leap.x, leap.row, -1.2, 5 * leap.size);
      if (leap.age > LEAP_SECONDS) {
        this.disturb(leap.x + leap.way * 30 * leap.size, leap.row, -1.8, 7 * leap.size);
        this.leaps.splice(i, 1);
      }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rocket = this.rockets[i];
      rocket.y += rocket.vy * dt;
      if (rocket.y < rocket.top) {
        this.burst(rocket.x, rocket.y);
        this.rockets.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const spark = this.sparks[i];
      const drag = Math.exp(-(spark.life > 1 ? 1.7 : 0.2) * dt);
      spark.vx *= drag;
      spark.vy = spark.vy * drag + (spark.life > 1 ? 9 : 70) * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.age += dt;
      if (spark.age > spark.life) this.sparks.splice(i, 1);
    }
  }

  private ripple(dt: number): void {
    const { columns, seaRows } = this;
    this.owed = Math.min(0.1, this.owed + dt);
    while (this.owed >= RIPPLE_STEP) {
      this.owed -= RIPPLE_STEP;
      const { water, before } = this;
      for (let j = 0; j < seaRows; j++) {
        const up = j > 0 ? -columns : 0;
        const down = j < seaRows - 1 ? columns : 0;
        for (let i = 0; i < columns; i++) {
          const at = j * columns + i;
          const here = water[at];
          const side = (i > 0 ? water[at - 1] : here) + (i < columns - 1 ? water[at + 1] : here) - 2 * here;
          const tall = water[at + up] + water[at + down] - 2 * here;
          before[at] = (2 * here - before[at] + 0.3 * side + 0.075 * tall) * 0.988;
        }
      }
      this.water = before;
      this.before = water;
    }
  }

  private stepBody(dt: number): void {
    const { body, horizon } = this;
    if (body.held) return;
    const goalY = body.setting ? horizon + body.radius * 1.5 : body.homeY;
    const pull = body.setting ? 5 : 7;
    const hold = body.setting ? 3 : 4.2;
    body.vx += ((body.homeX - body.x) * pull - body.vx * hold) * dt;
    body.vy += ((goalY - body.y) * pull - body.vy * hold) * dt;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
  }

  get sunk(): boolean {
    return this.body.y > this.horizon + this.body.radius * 0.95;
  }

  private stepSky(dt: number): void {
    const { hand, columns, horizon } = this;
    for (const cloud of this.clouds) {
      cloud.x += cloud.pace * dt;
      if (cloud.x - cloud.wide > columns) cloud.x = -cloud.wide;
      for (const puff of cloud.puffs) {
        if (hand) {
          const dx = cloud.x + puff.dx + puff.ox - hand.x;
          const dy = cloud.y + puff.dy + puff.oy - hand.y;
          const far = Math.hypot(dx, dy * 1.6) || 1;
          const reach = puff.rx * 1.7;
          if (far < reach) {
            const push = (1 - far / reach) * 170 * dt;
            puff.vx += (dx / far) * push;
            puff.vy += (dy / far) * push * 0.6;
          }
        }
        puff.vx += (-puff.ox * 0.9 - puff.vx * 1.5) * dt;
        puff.vy += (-puff.oy * 0.9 - puff.vy * 1.5) * dt;
        puff.ox += puff.vx * dt;
        puff.oy += puff.vy * dt;
      }
    }
    for (const star of this.stars) {
      const near = hand && hand.y < horizon ? 1 - Math.hypot(star.x - hand.x, star.y - hand.y) / 30 : 0;
      const goal = clamp(near * 2);
      star.seen += (goal - star.seen) * Math.min(1, dt * (goal > star.seen ? 7 : 1.1));
    }
    for (let i = this.gulls.length - 1; i >= 0; i--) {
      const gull = this.gulls[i];
      gull.beat += dt * (gull.stays ? 5 : 11);
      if (gull.stays) {
        if (hand && Math.hypot(hand.x - gull.x, hand.y - gull.y) < 14) gull.vy -= 60 * dt;
        gull.vy += (Math.sin(this.time * 0.7 + gull.beat * 0.1) * 2 - gull.vy) * dt;
        if (gull.x < this.roam.left) {
          if (this.roam.left > 0) gull.vx = Math.abs(gull.vx);
          else gull.x = columns + 5;
        }
        if (gull.x > columns + 6) {
          if (this.roam.left > 0) gull.vx = -Math.abs(gull.vx);
          else gull.x = -5;
        }
        if (gull.y < this.roam.top) gull.vy = 3;
        if (gull.y > this.roam.foot) gull.vy = -3;
      } else {
        gull.vy += 3 * dt;
        if (gull.y < -8 || gull.x < -12 || gull.x > columns + 12 || gull.y > horizon) {
          this.gulls.splice(i, 1);
          continue;
        }
      }
      gull.x += gull.vx * dt;
      gull.y += gull.vy * dt;
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const meteor = this.meteors[i];
      meteor.age += dt;
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vy * dt;
      if (meteor.age > 1.1) this.meteors.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i] += dt;
      if (this.rings[i] > 2.4) this.rings.splice(i, 1);
    }
  }

  private stepPerched(dt: number): void {
    const { hand, perched, perches } = this;
    for (let i = perched.length - 1; i >= 0; i--) {
      const bird = perched[i];
      const spot = perches[bird.spot];
      if (!spot) {
        perched.splice(i, 1);
        continue;
      }
      bird.beat += dt;
      bird.down = Math.min(1, bird.down + dt / 1.7);
      bird.x = spot.x + (1 - bird.down) ** 2 * 46 * bird.way;
      bird.y = spot.y - (1 - bird.down) ** 2 * 26;
      if (bird.down === 1 && hand && Math.hypot(hand.x - bird.x, hand.y - bird.y + 3) < 9) {
        this.release(bird.x, bird.y - 3, false);
        perched.splice(i, 1);
        this.nextBird = 5 + 5 * this.chance();
      }
    }
    this.nextBird -= dt;
    if (this.nextBird > 0 || perched.length >= Math.min(2, perches.length)) return;
    this.nextBird = 4 + 4 * this.chance();
    const spot = Math.floor(this.chance() * perches.length);
    if (perched.some((bird) => bird.spot === spot)) return;
    perched.push({ spot, x: -99, y: -99, down: 0, beat: this.chance() * 9, way: this.chance() > 0.5 ? 1 : -1 });
  }

  private printPerched(bird: Perched): void {
    const { night, horizon } = this;
    const { x, y, way, down, beat } = bird;
    const ink = night ? 0.85 : 1;
    if (down < 1) {
      const flap = Math.sin(beat * 15);
      for (const side of [-1, 1]) this.stroke(x, y - 2, x + side * 4, y - 3 - flap * 2.4, ink, ink, 1);
      return;
    }
    const look = Math.sin(beat * 0.9) > 0.5 ? -way : way;
    const face = -way;
    for (let i = -2; i <= 2; i++) this.dot(x + i, y - 3, ink, horizon);
    for (let i = -1; i <= 2; i++) this.dot(x + face * i, y - 4, ink, horizon);
    this.dot(x - face * 3, y - 3.4, ink, horizon);
    this.dot(x - face * 4, y - 4, ink, horizon);
    this.dot(x + face * 2, y - 5, ink, horizon);
    this.dot(x + face * 2, y - 6, ink, horizon);
    this.dot(x + face * 2 - look, y - 6, ink, horizon);
    this.dot(x + face * 2 - look * 2, y - 6, ink * 0.6, horizon);
    for (const side of [0, 1]) this.dot(x + side, y - 2, ink * 0.7, horizon);
  }

  private stepBoats(dt: number): void {
    const { columns, horizon, seaRows, water } = this;
    for (const boat of this.boats) {
      const way = boat.size * 0.7;
      if (!boat.held) {
        boat.x += boat.heading * (boat.pace + boat.gust * 34) * dt;
        if (boat.x > columns + way) boat.x = -way;
        if (boat.x < -way) {
          boat.x = this.beach ? -way : columns + way;
          if (this.beach) boat.heading = 1;
        }
      }
      if (this.beach) {
        const shallow = this.beach.rest(boat.depth) - boat.size * 1.1 - columns * 0.03;
        if (boat.x > shallow) {
          boat.x = shallow;
          boat.heading = -1;
        }
      }
      boat.gust *= Math.exp(-1.1 * dt);
      const row = clamp(Math.round(boat.depth * seaRows), 0, seaRows - 1) * columns;
      const read = (x: number) => water[row + clamp(Math.round(x), 0, columns - 1)];
      const fore = read(boat.x + boat.size * 0.35);
      const aft = read(boat.x - boat.size * 0.35);
      const swell = Math.sin(this.time * 1.1 + boat.x * 0.06 + boat.depth * 9);
      boat.lift += ((fore + aft) * 1.1 + swell * 0.5 * (0.3 + boat.depth) - boat.lift) * Math.min(1, dt * 6);
      const lean = clamp((fore - aft) * 0.45, -0.3, 0.3) + swell * 0.035 - boat.heading * boat.gust * 0.3;
      boat.tilt += (lean - boat.tilt) * Math.min(1, dt * 5);
      if (boat.gust > 0.12 && this.chance() < dt * 20) {
        this.disturb(boat.x - boat.heading * boat.size * 0.45, horizon + boat.depth * seaRows + 1, -0.5, Math.max(2.5, boat.size * 0.16));
      }
    }
  }

  private stepTown(dt: number): void {
    const { hand, columns } = this;
    this.swing *= Math.exp(-0.55 * dt);
    this.nextLight -= dt;
    if (this.nextLight <= 0 && this.windows.length > 0) {
      this.nextLight = 1.4 + 3 * this.chance();
      const pane = this.windows[Math.floor(this.chance() * this.windows.length)];
      this.turn(pane);
    }
    for (const pane of this.windows) {
      pane.rest = Math.max(0, pane.rest - dt);
      if (hand && pane.rest === 0) {
        const x = pane.cell % columns;
        const y = Math.floor(pane.cell / columns);
        if (Math.hypot(x - hand.x, y - hand.y) < 4.5) this.turn(pane);
      }
      pane.glow += ((pane.lit ? 1 : 0) - pane.glow) * Math.min(1, dt * 9);
    }
  }

  private turn(pane: { cell: number; lit: boolean; rest: number }): void {
    const lit = !pane.lit;
    for (const other of this.windows) {
      if (other.cell !== pane.cell && Math.abs(other.cell - pane.cell) !== this.columns) continue;
      other.lit = lit;
      other.rest = 1.6;
    }
  }

  private dot(x: number, y: number, tone: number, floor = this.horizon): void {
    const column = Math.round(x);
    const row = Math.round(y);
    if (column < 0 || column >= this.columns || row < 0 || row >= floor) return;
    const at = row * this.columns + column;
    if (tone > this.tone[at]) this.tone[at] = tone;
  }

  private stroke(ax: number, ay: number, bx: number, by: number, from: number, to: number, skip = 1): void {
    const long = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)));
    for (let i = 0; i <= long; i += skip) {
      const t = long ? i / long : 0;
      this.dot(ax + (bx - ax) * t, ay + (by - ay) * t, from + (to - from) * t);
    }
  }

  print(): Float32Array {
    this.tone.fill(0);
    this.printHeaven();
    this.printTown();
    this.printFlights();
    this.printSea();
    this.beach?.printSand(this.tone);
    for (const boat of this.boats) this.printBoat(boat);
    this.printLeaps();
    this.beach?.printLife(this.tone);
    for (const bird of this.perched) this.printPerched(bird);
    return this.tone;
  }

  private printHeaven(): void {
    const { tone, columns, horizon, night, body, time } = this;
    if (night) {
      for (const star of this.stars) {
        const twinkle = 0.62 + 0.38 * Math.sin(time * star.pace + star.x);
        const bright = clamp(star.bright * twinkle + star.seen);
        this.dot(star.x, star.y, bright);
        if (star.bright > 0.82 || star.seen > 0.6) {
          const arm = (star.bright > 0.82 ? 0.28 * twinkle : 0) + star.seen * 0.3;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.dot(star.x + dx, star.y + dy, arm);
        }
      }
      for (let i = 0; i < this.stars.length; i++) {
        const star = this.stars[i];
        if (star.seen < 0.05) continue;
        let links = 0;
        for (let j = i + 1; j < this.stars.length && links < 2; j++) {
          const other = this.stars[j];
          if (other.seen < 0.05 || Math.hypot(star.x - other.x, star.y - other.y) > 24) continue;
          links += 1;
          const shine = Math.min(star.seen, other.seen) * 0.75;
          this.stroke(star.x, star.y, other.x, other.y, shine, shine, 2);
        }
      }
    }

    const halo = body.radius * (night ? 3.4 : 2.7);
    for (let row = Math.max(0, Math.floor(body.y - halo)); row < Math.min(horizon, body.y + halo); row++) {
      for (let column = Math.max(0, Math.floor(body.x - halo)); column < Math.min(columns, body.x + halo); column++) {
        const dx = (column - body.x) / body.radius;
        const dy = (row - body.y) / body.radius;
        const far = Math.hypot(dx, dy);
        const at = row * columns + column;
        if (far <= 1) {
          tone[at] = night ? moonTone(dx, dy) : sunTone(dx, dy);
        } else if (far < halo / body.radius) {
          const fade = 1 - (far - 1) / (halo / body.radius - 1);
          tone[at] = Math.max(tone[at], fade ** 2.4 * (night ? 0.3 : 0.26));
        }
      }
    }

    for (const cloud of this.clouds) {
      const reach = cloud.wide;
      const top = Math.max(0, Math.floor(cloud.y - reach * 0.6));
      const foot = Math.min(horizon, Math.ceil(cloud.y + reach * 0.3));
      const left = Math.max(0, Math.floor(cloud.x - reach));
      const right = Math.min(columns, Math.ceil(cloud.x + reach));
      for (let row = top; row < foot; row++) {
        for (let column = left; column < right; column++) {
          let mass = 0;
          let shade = 0;
          for (const puff of cloud.puffs) {
            const dx = (column - cloud.x - puff.dx - puff.ox) / puff.rx;
            const dy = (row - cloud.y - puff.dy - puff.oy) / puff.ry;
            const near = 1 - dx * dx - dy * dy;
            if (near <= 0) continue;
            mass += near;
            shade += near * (0.5 + 0.5 * dy + 0.2 * dx);
          }
          if (mass <= 0) continue;
          const at = row * columns + column;
          const body = smooth(0, 0.4, mass + 0.16 * (grain(column * 0.22, row * 0.3) - 0.5));
          const belly = shade / mass;
          const ink = night ? 0.05 + 0.2 * (1 - belly) : 0.05 + 0.5 * belly * belly;
          tone[at] = tone[at] * (1 - body) + ink * body;
        }
      }
    }

    const { belfry } = this.town;
    for (const age of this.rings) {
      if (age <= 0) continue;
      const radius = age * RING_SPEED;
      const loud = 0.75 * (1 - age / 2.4) ** 1.4;
      const many = Math.ceil(radius * 6.4);
      const cx = belfry.x + belfry.width / 2;
      const cy = belfry.y + belfry.height / 2;
      for (let i = 0; i < many; i++) {
        const turn = (i / many) * Math.PI * 2;
        this.dot(cx + Math.cos(turn) * radius, cy + Math.sin(turn) * radius, loud);
      }
    }
    for (const meteor of this.meteors) {
      const shine = Math.sin(Math.PI * clamp(meteor.age / 1.1));
      const long = 0.26;
      this.stroke(meteor.x, meteor.y, meteor.x - meteor.vx * long, meteor.y - meteor.vy * long, shine, 0);
      this.dot(meteor.x, meteor.y + 1, shine * 0.6);
    }
    for (const rocket of this.rockets) {
      if (rocket.y < horizon) this.stroke(rocket.x, rocket.y, rocket.x, rocket.y + 9, 0.9, 0);
    }
  }

  private printTown(): void {
    const { tone, town, landTone, columns, horizon, night } = this;
    const end = horizon * columns;
    for (let at = 0; at < end; at++) {
      const cover = town.cover[at];
      if (cover > 0) tone[at] = tone[at] * (1 - cover) + landTone[at];
    }
    for (const pane of this.windows) {
      tone[pane.cell] = pane.wall + ((night ? 1 : pane.wall > 0.5 ? 0 : 0.95) - pane.wall) * pane.glow;
    }
    const { belfry } = town;
    const swing = this.swing > 0.02 ? Math.sin(this.time * 7.5) * this.swing : 0;
    const cx = belfry.x + belfry.width / 2 + swing * belfry.width * 0.16;
    const size = belfry.width * 0.085;
    const foot = belfry.y + belfry.height * 0.74;
    for (let row = Math.floor(foot - size * 2.4); row <= foot; row++) {
      const wide = size * (row > foot - 1 ? 1.25 : 0.55 + 0.45 * smooth(foot - size * 2.4, foot, row));
      for (let column = Math.round(cx - wide); column <= Math.round(cx + wide); column++) this.dot(column, row, 0.95);
    }
  }

  private printFlights(): void {
    const { horizon, night } = this;
    for (const gull of this.gulls) {
      const flap = Math.sin(gull.beat);
      const span = gull.stays ? 4 : 3.4;
      const shade = night ? 0.8 : 1;
      for (const side of [-1, 1]) {
        this.stroke(gull.x, gull.y, gull.x + side * span * 0.5, gull.y - 1.2 - flap * 1.1, shade, shade);
        this.stroke(gull.x + side * span * 0.5, gull.y - 1.2 - flap * 1.1, gull.x + side * span, gull.y - 0.4 - flap * 2.2, shade, shade * 0.6);
      }
    }
    for (const spark of this.sparks) {
      const left = 1 - spark.age / spark.life;
      const floor = spark.life > 1 ? horizon : this.rows;
      this.dot(spark.x, spark.y, clamp(left * 1.5), floor);
      if (spark.life > 1) {
        this.stroke(spark.x, spark.y, spark.x - spark.vx * 0.2, spark.y - spark.vy * 0.2, clamp(left * 1.1), left * 0.12);
      }
    }
  }

  private printSea(): void {
    const { tone, town, columns, horizon, seaRows, water, night, time, body } = this;
    const up = clamp((horizon + body.radius - body.y) / (body.radius * 2));
    const wash = night ? 0.015 : 0.03;
    for (let j = 0; j < seaRows; j++) {
      const near = (j + 0.5) / seaRows;
      const far = 1 / (near + 0.07);
      const tight = (far * far) / seaRows;
      const clear = 1 / (1 + (tight * 1.5) ** 2);
      const streakRow = j * 0.9 + time * 0.35;
      const mirror = horizon - 1 - Math.round(j * 1.12);
      const mirrorFade = (night ? 0.72 : 0.5) * (1 - near) ** 1.1;
      const path = body.radius * (0.55 + 1.5 * near);
      for (let i = 0; i < columns; i++) {
        const at = (horizon + j) * columns + i;
        const wx = (i - columns * 0.5) * far * 0.011;
        const bend = Math.sin(wx * 1.3 + time * 0.21) * 1.1 + Math.sin(wx * 2.9 - time * 0.33 + far) * 0.45;
        const swell = Math.sin(far * 4.4 + bend + time * 0.85);
        const streak = grain(i * (0.03 + 0.07 * (1 - near)) + time * 0.4 + j * 3.1, streakRow);
        const crest = smooth(-0.1, 1, swell + 0.5 * (streak - 0.5));
        let ink = wash + crest * clear * (night ? 0.5 : 0.62) + smooth(0.6, 0.9, streak) * (1 - clear * 0.6) * 0.3;

        if (j < 2 && town.cover[(horizon - 1) * columns + i] > 0) {
          if (!night) ink *= 0.25;
          ink += (night ? 0.5 : 0.25) * smooth(0.35, 0.7, grain(i * 0.3 + time * 0.8, j + time * 0.5));
        }
        const height = water[j * columns + i];
        const slope = height - (i > 0 ? water[j * columns + i - 1] : height);
        ink += clamp(height * 0.9, -0.5, 0.95) + Math.abs(slope) * 0.5;

        if (mirror >= 0) {
          const sway = Math.round(swell * (0.6 + 3.2 * near) + height * 7);
          const source = clamp(i + sway, 0, columns - 1);
          const seen = tone[mirror * columns + source];
          const broken = 0.35 + 0.65 * smooth(0.25, 0.6, streak);
          ink += Math.max(0, seen - 0.1) * mirrorFade * broken * (night || j > 1 ? 1 : 0.2);
        }

        const dx = (i - body.x) / path;
        if (dx > -2.4 && dx < 2.4 && up > 0) {
          const glint = grain(i * 0.16 + time * 0.7, j * 0.95 - time * 0.9);
          ink += Math.exp(-dx * dx * 1.5) * up * smooth(0.42, 0.66, glint + 0.1 * swell) * (night ? 0.95 : 0.8);
        }
        tone[at] = Math.max(tone[at], clamp(ink));
      }
    }
  }

  private printBoat(boat: Boat): void {
    const { columns, rows, tone, night, time } = this;
    const plan = boat.kind === "sloop" ? SLOOP : LATEEN;
    const foot = this.keel(boat);
    const { size, heading } = boat;
    const cos = Math.cos(boat.tilt);
    const sin = Math.sin(boat.tilt);
    const left = Math.max(0, Math.floor(boat.x - size * 0.95));
    const right = Math.min(columns - 1, Math.ceil(boat.x + size * 0.95));
    const read = (x: number, y: number): number => {
      const dx = (x - boat.x) / size;
      const dy = (foot - y) / size;
      const px = (dx * cos - dy * sin) * heading;
      const py = dx * sin + dy * cos;
      if (inside(plan.hull, px, py)) return night ? 0.42 + (py > -0.02 ? 0.5 : 0) : 1;
      if (Math.abs(px + 0.005) * size < 0.5 && py > 0 && py < 1.08 && boat.kind === "sloop") return night ? 0.7 : 1;
      if (inside(plan.main, px, py)) return night ? 0.98 - 0.45 * clamp(-px * 2) : 0.04 + 0.7 * clamp(-px * 2.2) ** 2;
      if (plan.jib.length > 0 && inside(plan.jib, px, py)) return night ? 0.72 - 0.4 * px : 0.16 + 0.5 * px;
      return -1;
    };
    const deep = Math.ceil(size * 0.8);
    for (let j = 0; j < deep; j++) {
      const row = Math.round(foot + size * 0.12) + j;
      if (row >= rows) break;
      const fade = 0.55 * (1 - j / deep);
      for (let column = left; column <= right; column++) {
        const sway = Math.sin(j * 0.8 + time * 2.2) * (0.4 + j * 0.09);
        const seen = read(column + sway, foot - j * 1.25);
        if (seen > 0) {
          const at = row * columns + column;
          tone[at] = clamp(tone[at] * 0.6 + seen * fade);
        }
      }
    }
    for (let row = Math.max(0, Math.floor(foot - size * 1.2)); row <= Math.min(rows - 1, foot + size * 0.2); row++) {
      for (let column = left; column <= right; column++) {
        let ink = 0;
        let cover = 0;
        for (const [ox, oy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
          const seen = read(column + ox, row + oy);
          if (seen < 0) continue;
          ink += seen / 4;
          cover += 0.25;
        }
        if (cover > 0) {
          const at = row * columns + column;
          const edge =
            !night && (read(column - 1, row) < 0 || read(column + 1, row) < 0 || read(column, row - 1) < 0);
          tone[at] = edge ? 0.9 : tone[at] * (1 - cover) + ink;
        } else if (read(column - 1, row) >= 0 || read(column + 1, row) >= 0 || read(column, row + 1) >= 0) {
          tone[row * columns + column] *= 0.3;
        }
      }
    }
  }

  private printLeaps(): void {
    for (const leap of this.leaps) {
      if (leap.age < 0) continue;
      const path = (t: number): Point => [
        leap.x + leap.way * 30 * leap.size * t,
        leap.row - Math.sin(Math.PI * t) * 17 * leap.size,
      ];
      const now = leap.age / LEAP_SECONDS;
      DOLPHIN.forEach((girth, joint) => {
        const t = now * 1.45 - joint * 0.045;
        if (t <= 0 || t >= 1) return;
        const [x, y] = path(t);
        const thick = girth * 1.9 * leap.size;
        for (let row = Math.floor(y - thick); row <= y + thick; row++) {
          if (row > leap.row) continue;
          for (let column = Math.floor(x - thick); column <= x + thick; column++) {
            const far = Math.hypot(column - x, row - y);
            if (far <= thick) this.dot(column, row, row > y + thick * 0.35 ? 0.35 : 1, this.rows);
          }
        }
        if (joint === 4) {
          for (let i = 0; i < 3 * leap.size; i++) this.dot(x - leap.way * (i * 0.8 + 0.5), y - thick - i * 0.5, 1, this.rows);
        }
        if (joint === DOLPHIN.length - 1) {
          for (const side of [-1, 1]) this.dot(x - leap.way * 1.2, y + side * 1.4 * leap.size, 1, this.rows);
        }
      });
    }
  }
}

function sunTone(dx: number, dy: number): number {
  const lit = clamp(0.5 - 0.42 * dx - 0.5 * dy);
  return 0.5 + 0.5 * (1 - lit) ** 0.8;
}

function moonTone(dx: number, dy: number): number {
  const round = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
  const lit = clamp(0.25 + 0.75 * (-0.45 * dx - 0.45 * dy + 0.75 * round));
  let ink = 0.18 + 0.9 * lit;
  for (const [x, y, r] of [[-0.3, -0.25, 0.24], [0.22, 0.12, 0.3], [-0.18, 0.42, 0.17], [0.38, -0.42, 0.15]] as const) {
    const far = Math.hypot(dx - x, dy - y) / r;
    if (far < 1) ink -= 0.34 * (1 - far * far * 0.6);
  }
  return clamp(ink, 0.08);
}
