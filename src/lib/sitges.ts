export type SitgesView = "night" | "sunset";

export interface SkylinePlacement {
  view: SitgesView;
  columns: number;
  rows: number;
  horizon: number;
  x: number;
  height: number;
}

export interface TownWindow {
  cell: number;
  lit: boolean;
  wall: number;
}

export interface Skyline {
  tone: Float32Array;
  cover: Float32Array;
  windows: TownWindow[];
  lamps: { x: number; y: number }[];
  belfry: { x: number; y: number; width: number; height: number };
}

type Tone = number | ((x: number, y: number) => number);
type Point = readonly [number, number];

const FINE = 3;
const PANE = 2;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function scatter(seed: number): number {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

class Sheet {
  readonly width: number;
  readonly height: number;
  readonly ink: Float32Array;
  readonly panes = new Map<number, { lit: boolean; wall: number }>();
  private readonly place: SkylinePlacement;

  constructor(place: SkylinePlacement) {
    this.place = place;
    this.width = place.columns * FINE;
    this.height = place.rows * FINE;
    this.ink = new Float32Array(this.width * this.height).fill(-1);
  }

  get hair(): number {
    return 0.5 / this.place.height;
  }

  middle(x: number): number {
    return Math.round(x * this.place.height) / this.place.height;
  }

  get row(): number {
    return 1 / this.place.height;
  }

  private stamp(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    tone: Tone,
    inside: (x: number, y: number) => boolean,
  ): void {
    const { place } = this;
    const left = Math.max(0, Math.floor((place.x + x0 * place.height) * FINE));
    const right = Math.min(this.width - 1, Math.ceil((place.x + x1 * place.height) * FINE));
    const top = Math.max(0, Math.floor((place.horizon - y1 * place.height) * FINE));
    const bottom = Math.min(
      this.height - 1,
      Math.ceil((place.horizon - y0 * place.height) * FINE),
    );
    for (let row = top; row <= bottom; row++) {
      const y = (place.horizon - (row + 0.5) / FINE) / place.height;
      for (let column = left; column <= right; column++) {
        const x = ((column + 0.5) / FINE - place.x) / place.height;
        if (!inside(x, y)) continue;
        this.ink[row * this.width + column] = clamp01(
          typeof tone === "number" ? tone : tone(x, y),
        );
      }
    }
  }

  rect(x0: number, y0: number, x1: number, y1: number, tone: Tone): void {
    this.stamp(x0, y0, x1, y1, tone, (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1);
  }

  disc(cx: number, cy: number, rx: number, ry: number, tone: Tone): void {
    this.stamp(
      cx - rx,
      cy - ry,
      cx + rx,
      cy + ry,
      tone,
      (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1,
    );
  }

  poly(points: readonly Point[], tone: Tone): void {
    const xs = points.map((point) => point[0]);
    const ys = points.map((point) => point[1]);
    this.stamp(
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
      tone,
      (x, y) => {
        let within = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [ax, ay] = points[i];
          const [bx, by] = points[j];
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
            within = !within;
          }
        }
        return within;
      },
    );
  }

  line(ax: number, ay: number, bx: number, by: number, width: number, tone: Tone): void {
    const half = Math.max(width / 2, this.hair);
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy || 1;
    this.stamp(
      Math.min(ax, bx) - half,
      Math.min(ay, by) - half,
      Math.max(ax, bx) + half,
      Math.max(ay, by) + half,
      tone,
      (x, y) => {
        const along = clamp01(((x - ax) * dx + (y - ay) * dy) / length);
        return Math.hypot(x - ax - along * dx, y - ay - along * dy) <= half;
      },
    );
  }

  windows(x0: number, y0: number, x1: number, y1: number, share: number): void {
    const { height, horizon, x, columns } = this.place;
    const stepX = Math.max(3, Math.round(0.05 * height));
    const stepY = Math.max(3, Math.round(0.075 * height));
    const left = Math.ceil(x + x0 * height);
    const right = Math.floor(x + x1 * height) - 1;
    const top = Math.ceil(horizon - y1 * height);
    const bottom = Math.floor(horizon - y0 * height) - 1;
    const tall = height > 60 ? 2 : 1;
    for (let row = top; row + tall - 1 <= bottom; row += stepY) {
      for (let column = left; column <= right; column += stepX) {
        if (column < 0 || column >= columns || row < 0) continue;
        const seed = x0 * 91 + ((column - left) / stepX) * 13 + ((row - top) / stepY) * 57;
        const lit = scatter(seed) <= share;
        for (let pane = 0; pane < tall; pane++) {
          const at = (row + pane) * FINE;
          const wall = this.ink[at * this.width + column * FINE];
          this.panes.set((row + pane) * columns + column, { lit, wall });
          for (let fine = 0; fine < FINE; fine++) {
            const start = (at + fine) * this.width + column * FINE;
            this.ink.fill(PANE, start, start + FINE);
          }
        }
      }
    }
  }

  arch(cx: number, y0: number, y1: number, half: number, tone: Tone): void {
    this.rect(cx - half, y0, cx + half, y1 - half, tone);
    this.disc(cx, y1 - half, half, half, tone);
  }
}

interface TowerTones {
  left: number;
  middle: number;
  right: number;
  opening: number;
  trim: number;
  dome: number;
}

const BELL_FLOOR = 0.625;
const BELL_CEILING = 0.752;
const FULL = 1;
const FAR = 0.94;
const TOWER_HALF = 0.087;

function tallTower(sheet: Sheet, base: number, scale: number, tones: TowerTones): void {
  const half = TOWER_HALF * scale;
  const at = (y: number) => 1 - (1 - y) * scale;
  const faces = (y0: number, y1: number, reach: number) => {
    sheet.rect(-reach, y0, -reach * 0.42, y1, tones.left);
    sheet.rect(-reach * 0.42, y0, reach * 0.42, y1, tones.middle);
    sheet.rect(reach * 0.42, y0, reach, y1, tones.right);
  };

  faces(base, at(0.605), half);
  sheet.rect(-half * 1.08, at(0.605), half * 1.08, at(BELL_FLOOR), tones.trim);
  faces(at(BELL_FLOOR), at(BELL_CEILING), half);
  sheet.arch(0, at(0.645), at(0.742), half * 0.27, tones.opening);
  sheet.arch(-half * 0.68, at(0.65), at(0.732), half * 0.13, tones.opening);
  sheet.arch(half * 0.68, at(0.65), at(0.732), half * 0.13, tones.opening);

  sheet.rect(-half * 1.12, at(BELL_CEILING), half * 1.12, at(0.768), tones.trim);
  faces(at(0.768), at(0.8), half * 0.98);
  sheet.rect(-half * 1.02, at(0.794), half * 1.02, at(0.803), tones.trim);
  for (const side of [-0.94, 0.94]) {
    sheet.disc(half * side, at(0.812), half * 0.12, at(0.824) - at(0.812), tones.trim);
  }
  faces(at(0.803), at(0.848), half * 0.72);
  sheet.rect(-half * 0.8, at(0.848), half * 0.8, at(0.861), tones.trim);
  sheet.poly(
    [
      [-half * 0.62, at(0.861)],
      [-half * 0.42, at(0.878)],
      [-half * 0.3, at(0.903)],
      [-half * 0.3, at(0.915)],
      [-half * 0.2, at(0.93)],
      [half * 0.2, at(0.93)],
      [half * 0.3, at(0.915)],
      [half * 0.3, at(0.903)],
      [half * 0.42, at(0.878)],
      [half * 0.62, at(0.861)],
    ],
    tones.dome,
  );
  sheet.rect(-half * 0.13, at(0.93), half * 0.13, at(0.945), tones.trim);
  sheet.disc(0, at(0.965), half * 0.11, at(0.99) - at(0.965), tones.trim);
  sheet.line(0, at(0.945), 0, Math.max(1, at(0.99) + sheet.row), 0, tones.trim);
}

function ironBelfry(sheet: Sheet, x: number, base: number, scale: number, tone: number): void {
  const cx = sheet.middle(x);
  const half = 0.031 * scale;
  const up = (y: number) => base + y * scale;
  for (const side of [-1, -0.36, 0.36, 1]) {
    sheet.line(cx + side * half, base, cx + side * half * 0.9, up(0.07), 0, tone);
  }
  sheet.rect(cx - half * 1.2, up(0.07), cx + half * 1.2, up(0.086), tone);
  sheet.disc(cx, up(0.095), half * 0.5, 0.032 * scale, tone);
  sheet.line(cx, up(0.12), cx, up(0.17), 0, tone);
  sheet.line(cx - half * 0.3, up(0.152), cx + half * 0.45, up(0.152), 0, tone);
}

function palm(sheet: Sheet, x: number, base: number, height: number, tone: number, size = 1): void {
  const lean = (scatter(x * 31) - 0.5) * 0.04;
  const top = sheet.middle(x + lean);
  const crown = base + height;
  sheet.line(x, base, x + lean * 0.4, base + height * 0.5, 0.011, tone);
  sheet.line(x + lean * 0.4, base + height * 0.5, top, crown, 0.011, tone);
  const reach = 0.1 * size;
  for (const [angle, long] of [
    [-0.55, 0.62], [-0.1, 0.9], [0.4, 1.05], [0.85, 1], [1.3, 0.85],
  ] as const) {
    for (const side of [-1, 1]) {
      const length = reach * long * (0.88 + 0.24 * scatter(x * 53 + angle * 7 + side));
      let fromX = top;
      let fromY = crown;
      for (let joint = 1; joint <= 6; joint++) {
        const t = joint / 6;
        const toX = top + side * Math.cos(angle) * length * t;
        const toY = crown + length * (Math.sin(angle) * t - 0.42 * t * t);
        sheet.line(fromX, fromY, toX, toY, 0.012 * (1.1 - 0.9 * t), tone);
        fromX = toX;
        fromY = toY;
      }
    }
  }
}

function drawNight(sheet: Sheet, lamps: Point[]): void {
  const ground = 0.16;
  const quay = 0.06;

  sheet.poly(
    [
      [-3.4, 0], [-3.2, 0.2], [-2.7, 0.3], [-2.2, 0.41], [-1.8, 0.38], [-1.3, 0.3],
      [-0.6, 0.3], [0.1, 0.2], [0.45, 0.12], [0.8, 0.06], [1.2, 0.02], [1.6, 0],
    ],
    0.015,
  );

  for (const [row, step, lift, light] of [
    [0, 0.2, 0.1, 0.07],
    [1, 0.25, 0, 0.17],
  ] as const) {
    let x = -0.37;
    for (let house = 0; x > -3; house++) {
      const seed = house * 7 + row * 53;
      const width = step * (0.75 + 0.6 * scatter(seed));
      const fade = Math.max(0.3, 1 + (x + 0.37) * 0.3);
      const top = quay + (0.17 + 0.12 * scatter(seed + 1)) * fade + lift * fade;
      const tone = light * (0.75 + 0.5 * scatter(seed + 2)) * (0.55 + 0.45 * fade);
      sheet.rect(x - width, quay, x, top, tone);
      sheet.rect(x - width, top - 0.014, x, top, tone * 2.2);
      sheet.windows(x - width + 0.02, quay + 0.03, x - 0.02, top - 0.02, 0.34);
      x -= width;
    }
  }

  const flood = (base: number) => (_x: number, y: number) =>
    base * (1.08 - 0.42 * clamp01((y - ground) / 0.6));
  const stone = (base: number) => (x: number, y: number) =>
    base + 0.13 * Math.sin(x * 74 + Math.sin(y * 96) * 2.2) * Math.sin(y * 118 + x * 9);

  sheet.rect(0.09, ground, 0.205, 0.355, flood(0.5));
  sheet.poly([[0.09, 0.355], [0.212, 0.355], [0.212, 0.363], [0.09, 0.378]], 0.85);
  sheet.arch(0.151, 0.262, 0.318, 0.014, 0);
  sheet.arch(0.151, ground, 0.212, 0.019, 0);

  sheet.poly(
    [
      [-0.397, ground], [-0.397, 0.5], [-0.264, 0.5], [-0.235, 0.512], [-0.21, 0.53],
      [-0.185, 0.543], [-0.16, 0.547], [-0.135, 0.54], [-0.11, 0.52], [-0.085, 0.505],
      [-0.055, 0.5], [0.093, 0.5], [0.093, ground],
    ],
    flood(0.7),
  );
  for (const [x, y] of [[-0.205, 0.535], [-0.16, 0.548], [-0.117, 0.53]] as const) {
    sheet.line(x, y, x, y + 0.024, 0.011, 0.95);
  }
  sheet.disc(-0.158, 0.397, 0.039, 0.039, 1);
  sheet.disc(-0.158, 0.397, 0.027, 0.027, 0);
  sheet.rect(-0.198, ground, -0.076, 0.312, 1);
  sheet.disc(-0.137, 0.316, 0.016, 0.014, 1);
  sheet.rect(-0.166, ground, -0.108, 0.278, 0);

  sheet.rect(-0.4, ground, -0.263, 0.625, flood(0.95));
  sheet.rect(-0.285, 0.5, -0.263, 0.625, flood(0.5));
  sheet.rect(-0.405, 0.608, -0.258, 0.63, 1);
  sheet.rect(-0.263, 0.3, -0.254, 0.5, 0.2);
  sheet.rect(-0.4, 0.494, -0.263, 0.505, 1);
  sheet.disc(-0.334, 0.555, 0.03, 0.03, 0);
  sheet.disc(-0.334, 0.555, 0.019, 0.019, 1);
  ironBelfry(sheet, -0.332, 0.63, FULL, 0.9);

  tallTower(sheet, 0.48, FULL, {
    left: 0.98, middle: 0.82, right: 0.42, opening: 0, trim: 1, dome: 0.7,
  });
  sheet.rect(-0.096, 0.5, -0.088, 0.6, 0.1);
  sheet.rect(0.07, ground, 0.093, 0.48, flood(0.4));
  sheet.rect(-0.087, 0.474, 0.093, 0.486, 0.95);

  sheet.poly([[0.26, 0], [0.26, ground], [0.3, ground], [0.5, 0.035], [0.56, 0]], stone(0.3));
  sheet.line(0.27, ground + 0.022, 0.5, 0.055, 0.008, 0.95);
  sheet.poly([[-0.42, 0], [-0.42, ground], [0.27, ground], [0.27, 0]], stone(0.44));
  sheet.rect(-0.42, ground - 0.012, 0.27, ground + 0.004, 0.95);

  sheet.rect(-12, 0, -0.42, quay, (x, y) => 0.13 + 0.05 * Math.sin(x * 60 + y * 200));
  sheet.rect(-12, quay - 0.01, -0.42, quay, 0.6);
  for (const [x, height] of [
    [-0.64, 0.19], [-0.93, 0.25], [-1.2, 0.17], [-1.52, 0.24], [-1.98, 0.19], [-2.3, 0.25], [-2.8, 0.2],
  ] as const) {
    palm(sheet, x, quay, height, 0.85);
  }
  for (const [x, height] of [
    [-0.47, 0.2], [-0.285, 0.17], [0.03, 0.18], [0.225, 0.2],
  ] as const) {
    palm(sheet, x, 0.005, height, 0, 0.82);
  }
  const post = (x: number, y: number, rise: number) => {
    const at = sheet.middle(x);
    sheet.line(at, y, at, y + rise, 0, 0.7);
    sheet.disc(at, y + rise + 0.008, 0.016, 0.016, 1);
    lamps.push([at, y + rise + 0.008]);
  };
  for (let i = 0; i < 12; i++) post(-0.55 - i * 0.42, quay, 0.07);
  post(0.345, 0.14, 0.08);
  post(0.52, 0.02, 0.09);

  for (let i = 0; i < 16; i++) {
    const x = 0.66 + i * 0.062 + 0.03 * scatter(i + 40);
    sheet.line(x, 0.02, x, 0.07 + 0.07 * scatter(i + 60), 0, 0.3);
  }
  sheet.rect(0.5, 0, 3, 0.022, 0.4);
}

function drawSunset(sheet: Sheet): void {
  const roof = 0.95;

  sheet.rect(-1.5, 0, -0.45, 0.022, 0.7);

  sheet.rect(0.13, 0.5, 0.47, 0.7, 0.6);
  sheet.poly([[0.1, 0.69], [0.16, 0.725], [0.44, 0.725], [0.48, 0.69]], roof);
  sheet.rect(0.225, 0.66, 0.335, 0.745, 0.75);
  ironBelfry(sheet, 0.28, 0.745, FAR, 1);
  sheet.poly([[0.42, 0.6], [0.42, 0.74], [0.5, 0.775], [0.58, 0.76], [0.58, 0.6]], 0.5);

  sheet.rect(-0.1, 0.5, 0.5, 0.66, 0.6);
  tallTower(sheet, 0.5, FAR, {
    left: 0.72, middle: 0.9, right: 1, opening: 0, trim: 1, dome: 1,
  });
  sheet.poly([[-0.1, 0.6], [-0.09, 0.64], [0.1, 0.64], [0.16, 0.6]], roof);

  sheet.rect(0.68, 0.45, 0.95, 0.775, 0.42);
  sheet.windows(0.71, 0.64, 0.93, 0.75, 0.5);
  sheet.poly([[0.68, 0.76], [0.86, 0.795], [0.95, 0.79], [0.97, 0.75]], roof);
  sheet.rect(0.565, 0.45, 0.68, 0.835, 0.7);
  sheet.rect(0.552, 0.828, 0.693, 0.862, 1);
  for (const x of [0.59, 0.622, 0.655]) sheet.arch(x, 0.775, 0.805, 0.008, 0);

  sheet.rect(0.95, 0.45, 1.1, 0.7, 0.7);
  sheet.rect(1.09, 0.2, 1.73, 0.725, 0.24);
  sheet.poly([[1.08, 0.72], [1.12, 0.755], [1.26, 0.765], [1.34, 0.785], [1.44, 0.755], [1.72, 0.74], [1.74, 0.715]], roof);
  sheet.rect(1.45, 0.73, 1.54, 0.785, 0.95);
  sheet.windows(1.12, 0.48, 1.71, 0.69, 0.9);

  sheet.rect(-0.31, 0.5, -0.04, 0.73, (x) => (x < -0.22 ? 0.3 : 0.52));
  sheet.rect(-0.32, 0.72, -0.03, 0.738, roof);
  sheet.rect(-0.46, 0.18, -0.06, 0.62, (x) => x < -0.3 ? 0.14 : 0.34);
  sheet.rect(-0.47, 0.612, -0.05, 0.632, roof);
  sheet.windows(-0.42, 0.42, -0.1, 0.58, 0.75);

  sheet.rect(-0.06, 0.18, 0.3, 0.6, 0.6);
  sheet.rect(-0.07, 0.592, 0.31, 0.606, roof);
  sheet.windows(-0.02, 0.38, 0.27, 0.57, 0.35);
  sheet.rect(0.3, 0.45, 0.68, 0.64, 0.28);
  sheet.rect(0.29, 0.632, 0.56, 0.646, roof);
  sheet.windows(0.34, 0.51, 0.66, 0.62, 0.8);
  sheet.rect(0.68, 0.45, 1.1, 0.62, 0.55);
  sheet.rect(0.68, 0.612, 1.1, 0.628, roof);
  sheet.windows(0.72, 0.5, 1.06, 0.6, 0.6);

  sheet.rect(-0.44, 0.18, -0.24, 0.38, 0.14);
  sheet.rect(-0.45, 0.372, -0.23, 0.39, roof);
  sheet.windows(-0.41, 0.2, -0.26, 0.36, 0.9);
  sheet.rect(-0.24, 0.18, 0.02, 0.33, 0.42);
  sheet.rect(-0.25, 0.322, 0.03, 0.336, roof);
  sheet.windows(-0.21, 0.2, 0, 0.31, 0.8);

  sheet.rect(0.28, 0.38, 0.74, 0.5, 0.1);
  sheet.rect(0.27, 0.49, 0.75, 0.506, roof);
  sheet.windows(0.31, 0.395, 0.72, 0.475, 0.95);
  sheet.rect(0.78, 0.18, 1.25, 0.41, 0.34);
  sheet.poly([[0.76, 0.4], [0.84, 0.45], [1.17, 0.47], [1.26, 0.4]], 0.06);
  sheet.line(0.76, 0.4, 1.26, 0.4, 0.012, roof);
  sheet.rect(0.28, 0.18, 0.78, 0.38, 0.82);
  sheet.rect(0.27, 0.372, 0.79, 0.386, 1);
  for (const x of [0.42, 0.52, 0.62, 0.72]) sheet.rect(x - 0.03, 0.235, x + 0.03, 0.315, 0);
  for (const x of [0.88, 0.98, 1.08]) sheet.arch(x, 0.2, 0.32, 0.028, 0.9);

  let x = 1.73;
  for (let house = 0; house < 9; house++) {
    const width = 0.2 + 0.1 * scatter(house + 3);
    const top = 0.6 - 0.02 * house + 0.07 * scatter(house + 21);
    sheet.rect(x, 0.08, x + width, top, house % 2 ? 0.3 : 0.12);
    sheet.rect(x + width - 0.02, 0.08, x + width, top, 0.72);
    sheet.rect(x - 0.006, top - 0.014, x + width, top + 0.004, roof);
    sheet.windows(x + 0.03, 0.14, x + width - 0.04, top - 0.03, 0.85);
    x += width;
  }

  const rock: Point[] = [[-0.56, 0], [-0.53, 0.05], [-0.49, 0.08], [-0.48, 0.17]];
  for (let i = 0; i <= 42; i++) rock.push([-0.44 + i * 0.08, 0.185 + 0.012 * scatter(i + 9)]);
  rock.push([3.2, 0]);
  sheet.poly(rock, (px, py) => 0.84 + 0.16 * Math.sin(px * 48 + Math.sin(py * 70) * 2.4));
  sheet.rect(-0.47, 0.186, 3, 0.2, 0.25);
  palm(sheet, 0.33, 0.19, 0.17, 1, 0.9);
  palm(sheet, 0.17, 0.19, 0.13, 1, 0.75);
  palm(sheet, 1.33, 0.19, 0.2, 1, 0.95);
  palm(sheet, 1.9, 0.19, 0.18, 1, 0.9);
}

export function printSkyline(asked: SkylinePlacement): Skyline {
  const place = { ...asked, x: Math.floor(asked.x) + 0.5 };
  const { columns, rows, horizon, height } = place;
  const sheet = new Sheet(place);
  const lampPoints: Point[] = [];
  const night = place.view === "night";
  if (night) drawNight(sheet, lampPoints);
  else drawSunset(sheet);

  const size = columns * rows;
  const tone = new Float32Array(size);
  const cover = new Float32Array(size);
  const panes = new Float32Array(size);
  const part = 1 / (FINE * FINE);
  const lastRow = Math.min(rows, Math.ceil(horizon));

  for (let fineRow = 0; fineRow < lastRow * FINE; fineRow++) {
    const row = Math.floor(fineRow / FINE);
    for (let fine = 0; fine < sheet.width; fine++) {
      const ink = sheet.ink[fineRow * sheet.width + fine];
      if (ink < 0) continue;
      const cell = row * columns + Math.floor(fine / FINE);
      if (ink === PANE) panes[cell] += part;
      else tone[cell] += ink * part;
      cover[cell] += part;
    }
  }

  const windows: TownWindow[] = [];
  for (const [cell, pane] of sheet.panes) {
    if (panes[cell] > 0.99) windows.push({ cell, ...pane });
    else tone[cell] += panes[cell] * pane.wall;
  }

  const scale = night ? FULL : FAR;
  const half = TOWER_HALF * scale;
  const floor = 1 - (1 - BELL_FLOOR) * scale;
  const ceiling = 1 - (1 - BELL_CEILING) * scale;
  return {
    tone,
    cover,
    windows,
    lamps: lampPoints.map(([x, y]) => ({ x: place.x + x * height, y: horizon - y * height })),
    belfry: {
      x: place.x - half * height,
      y: horizon - ceiling * height,
      width: half * 2 * height,
      height: (ceiling - floor) * height,
    },
  };
}
