import { SHAPE_COLUMNS, SHAPE_ROWS, SHAPE_SIZE } from "./glyph-shape.ts";

export type SitgesView = "night" | "sunset";

export interface SkylinePlacement {
  view: SitgesView;
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  horizon: number;
  x: number;
  height: number;
}

export interface Skyline {
  tone: Float32Array;
  cover: Float32Array;
  parts: Float32Array;
  partCover: Float32Array;
  lamps: { x: number; y: number }[];
  shore: number;
  belfry: { x: number; y: number; width: number; height: number };
}

type Tone = number | ((x: number, y: number) => number);
type Point = readonly [number, number];

const FINE_X = SHAPE_COLUMNS * 2;
const FINE_Y = SHAPE_ROWS * 2;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function scatter(seed: number): number {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

class Sheet {
  readonly width: number;
  readonly height: number;
  readonly ink: Float32Array;
  private readonly stepX: number;
  private readonly stepY: number;
  private readonly place: SkylinePlacement;

  constructor(place: SkylinePlacement) {
    this.place = place;
    this.width = place.columns * FINE_X;
    this.height = place.rows * FINE_Y;
    this.ink = new Float32Array(this.width * this.height).fill(-1);
    this.stepX = place.cellWidth / FINE_X;
    this.stepY = place.cellHeight / FINE_Y;
  }

  get hair(): number {
    return this.stepX / this.place.height;
  }

  middle(x: number): number {
    const { cellWidth, height } = this.place;
    return (Math.round((x * height) / cellWidth) * cellWidth) / height;
  }

  get row(): number {
    return this.place.cellHeight / this.place.height;
  }

  private stamp(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    tone: Tone,
    inside: (x: number, y: number) => boolean,
  ): void {
    const { place, stepX, stepY } = this;
    const left = Math.max(0, Math.floor((place.x + x0 * place.height) / stepX));
    const right = Math.min(this.width - 1, Math.ceil((place.x + x1 * place.height) / stepX));
    const top = Math.max(0, Math.floor((place.horizon - y1 * place.height) / stepY));
    const bottom = Math.min(
      this.height - 1,
      Math.ceil((place.horizon - y0 * place.height) / stepY),
    );
    for (let row = top; row <= bottom; row++) {
      const y = (place.horizon - (row + 0.5) * stepY) / place.height;
      for (let column = left; column <= right; column++) {
        const x = ((column + 0.5) * stepX - place.x) / place.height;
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

  windows(x0: number, y0: number, x1: number, y1: number, tone: number, share: number): void {
    const { cellWidth, cellHeight, height, horizon, x, columns } = this.place;
    const stepX = Math.max(2, Math.round((0.055 * height) / cellWidth));
    const stepY = Math.max(2, Math.round((0.08 * height) / cellHeight));
    const left = Math.ceil((x + x0 * height) / cellWidth);
    const right = Math.floor((x + x1 * height) / cellWidth) - 1;
    const top = Math.ceil((horizon - y1 * height) / cellHeight);
    const bottom = Math.floor((horizon - y0 * height) / cellHeight) - 1;
    for (let row = top; row <= bottom; row += stepY) {
      for (let column = left; column <= right; column += stepX) {
        if (column < 0 || column >= columns || row < 0) continue;
        const seed = x0 * 91 + ((column - left) / stepX) * 13 + ((row - top) / stepY) * 57;
        if (scatter(seed) > share) continue;
        for (let fine = 0; fine < FINE_Y; fine++) {
          const start = (row * FINE_Y + fine) * this.width + column * FINE_X;
          this.ink.fill(tone, start, start + FINE_X);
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

const BELL_FLOOR = 0.47;
const BELL_CEILING = 0.72;

function tallTower(sheet: Sheet, base: number, half: number, tones: TowerTones): void {
  const rise = 1 - base;
  const at = (share: number) => base + rise * share;
  const faces = (y0: number, y1: number, reach: number) => {
    sheet.rect(-reach, y0, -reach * 0.42, y1, tones.left);
    sheet.rect(-reach * 0.42, y0, reach * 0.42, y1, tones.middle);
    sheet.rect(reach * 0.42, y0, reach, y1, tones.right);
  };

  faces(base, at(BELL_FLOOR), half);
  sheet.rect(-half * 1.1, at(BELL_FLOOR - 0.025), half * 1.1, at(BELL_FLOOR), tones.trim);
  faces(at(BELL_FLOOR), at(BELL_CEILING), half);
  const sill = at(BELL_FLOOR + 0.05);
  const head = at(BELL_CEILING - 0.03);
  sheet.arch(0, sill, head, half * 0.24, tones.opening);
  sheet.arch(-half * 0.7, sill, head - half * 0.1, half * 0.13, tones.opening);
  sheet.arch(half * 0.7, sill, head - half * 0.1, half * 0.13, tones.opening);

  sheet.rect(-half * 1.22, at(BELL_CEILING), half * 1.22, at(BELL_CEILING + 0.045), tones.trim);
  faces(at(BELL_CEILING + 0.045), at(0.83), half * 0.78);
  sheet.rect(-half * 0.88, at(0.83), half * 0.88, at(0.85), tones.trim);
  sheet.poly(
    [
      [-half * 0.76, at(0.85)],
      [-half * 0.66, at(0.885)],
      [-half * 0.42, at(0.915)],
      [-half * 0.2, at(0.935)],
      [half * 0.2, at(0.935)],
      [half * 0.42, at(0.915)],
      [half * 0.66, at(0.885)],
      [half * 0.76, at(0.85)],
    ],
    tones.dome,
  );
  sheet.rect(-half * 0.17, at(0.93), half * 0.17, at(0.965), tones.dome);
  sheet.line(0, at(0.96), 0, Math.max(1, at(0.965) + sheet.row * 1.5), 0, tones.trim);
}

function ironBelfry(sheet: Sheet, x: number, base: number, half: number, tone: number): void {
  const cx = sheet.middle(x);
  const rise = half * 3.1;
  const waist = base + rise * 0.55;
  for (const side of [-1, 0, 1]) {
    sheet.line(cx + side * half, base, cx + side * half * 0.92, waist, 0, tone);
  }
  sheet.line(cx - half * 1.15, waist, cx + half * 1.15, waist, 0.008, tone);
  sheet.line(cx - half, waist, cx - half * 0.2, base + rise * 0.8, 0, tone);
  sheet.line(cx + half, waist, cx + half * 0.2, base + rise * 0.8, 0, tone);
  sheet.disc(cx, base + rise * 0.82, half * 0.32, half * 0.26, tone);
  sheet.line(cx, base + rise * 0.8, cx, base + rise, 0, tone);
}

function palm(sheet: Sheet, x: number, base: number, height: number, tone: number): void {
  const lean = (scatter(x * 31) - 0.5) * 0.05;
  const top = sheet.middle(x + lean);
  const crown = base + height;
  sheet.line(x, base, x + lean * 0.4, base + height * 0.5, 0.01, tone * 0.7);
  sheet.line(x + lean * 0.4, base + height * 0.5, top, crown, 0.01, tone * 0.7);
  const reach = height * 0.42;
  for (const [out, up, fall] of [
    [1, 0.12, 0.62],
    [0.94, 0.42, 0.18],
    [0.5, 0.62, 0.5],
  ] as const) {
    for (const side of [-1, 1]) {
      let fromX = top;
      let fromY = crown;
      for (let joint = 1; joint <= 4; joint++) {
        const t = joint / 4;
        const toX = top + side * out * reach * t;
        const toY = crown + reach * (up * 2 * t - (up + fall) * t * t);
        sheet.line(fromX, fromY, toX, toY, 0.013 * (1.2 - 0.7 * t), tone);
        fromX = toX;
        fromY = toY;
      }
    }
  }
}

function drawNight(sheet: Sheet, lamps: Point[]): void {
  const ground = 0.17;
  const quay = 0.07;

  sheet.poly(
    [
      [-3.4, 0], [-3.2, 0.2], [-2.7, 0.3], [-2.2, 0.41], [-1.8, 0.38], [-1.3, 0.3],
      [-0.6, 0.3], [0.1, 0.31], [0.45, 0.22], [0.8, 0.12], [1.2, 0.05], [1.6, 0],
    ],
    0.015,
  );

  for (const [row, step, lift, light] of [
    [0, 0.2, 0.1, 0.07],
    [1, 0.25, 0, 0.15],
  ] as const) {
    let x = -0.66;
    for (let house = 0; x > -3; house++) {
      const seed = house * 7 + row * 53;
      const width = step * (0.75 + 0.6 * scatter(seed));
      const fade = Math.max(0.3, 1 + (x + 0.66) * 0.3);
      const top = quay + (0.15 + 0.1 * scatter(seed + 1)) * fade + lift * fade;
      const tone = light * (0.75 + 0.5 * scatter(seed + 2)) * (0.55 + 0.45 * fade);
      sheet.rect(x - width, quay, x, top, tone);
      sheet.rect(x - width, top - 0.014, x, top, tone * 2.2);
      sheet.windows(x - width + 0.02, quay + 0.03, x - 0.02, top - 0.02, 0.95, 0.3);
      x -= width;
    }
  }

  sheet.poly(
    [
      [-0.74, 0], [-0.74, ground], [0.44, ground], [0.5, 0.12], [0.6, 0.08],
      [0.68, 0.03], [0.8, 0],
    ],
    (x, y) => 0.2 + 0.1 * Math.sin(x * 70 + Math.sin(y * 90) * 2) + (x < 0.44 ? y : 0),
  );
  sheet.rect(-0.74, ground - 0.02, 0.44, ground, 0.5);

  const flood = (base: number) => (_x: number, y: number) =>
    base * (1.08 - 0.42 * clamp01((y - ground) / 0.6));

  sheet.rect(0.08, ground, 0.27, 0.37, 0.5);
  sheet.poly([[0.08, 0.37], [0.27, 0.37], [0.24, 0.395], [0.08, 0.41]], 0.3);
  sheet.arch(0.18, 0.24, 0.31, 0.018, 0);
  sheet.rect(0.27, ground, 0.41, 0.28, 0.36);
  sheet.rect(0.27, 0.27, 0.41, 0.28, 0.7);
  sheet.poly(
    [
      [-0.46, ground], [-0.46, 0.45], [-0.41, 0.455], [-0.37, 0.475], [-0.33, 0.51],
      [-0.29, 0.535], [-0.265, 0.545], [-0.24, 0.535], [-0.2, 0.51], [-0.16, 0.475],
      [-0.12, 0.455], [-0.06, 0.45], [-0.06, ground],
    ],
    flood(0.86),
  );
  for (const [x, y] of [[-0.35, 0.5], [-0.265, 0.55], [-0.18, 0.5]] as const) {
    sheet.line(x, y, x, y + 0.028, 0.012, 0.9);
  }
  sheet.disc(-0.265, 0.385, 0.05, 0.05, 1);
  sheet.disc(-0.265, 0.385, 0.034, 0.034, 0);
  sheet.rect(-0.33, ground, -0.2, 0.275, 1);
  sheet.arch(-0.265, ground, 0.25, 0.034, 0);

  sheet.rect(-0.64, ground, -0.45, 0.63, flood(0.92));
  sheet.rect(-0.49, ground, -0.45, 0.63, flood(0.5));
  sheet.rect(-0.655, 0.615, -0.435, 0.635, 1);
  sheet.disc(-0.565, 0.54, 0.032, 0.032, 0);
  sheet.disc(-0.565, 0.54, 0.018, 0.018, 1);
  ironBelfry(sheet, -0.545, 0.635, 0.05, 0.85);

  tallTower(sheet, ground, 0.098, {
    left: 0.98, middle: 0.8, right: 0.42, opening: 0, trim: 1, dome: 0.62,
  });

  sheet.rect(-12, 0, -0.74, quay, (x, y) => 0.13 + 0.05 * Math.sin(x * 60 + y * 200));
  sheet.rect(-12, quay - 0.01, -0.74, quay, 0.6);
  for (const [x, height] of [
    [-0.9, 0.3], [-1.14, 0.23], [-1.52, 0.31], [-1.98, 0.25], [-2.24, 0.3], [-2.8, 0.26],
  ] as const) {
    palm(sheet, x, quay, height, 0.9);
  }
  for (let i = 0; i < 12; i++) {
    const x = sheet.middle(-0.78 - i * 0.42);
    sheet.line(x, quay, x, quay + 0.075, 0, 0.7);
    sheet.disc(x, quay + 0.085, 0.017, 0.017, 1);
    lamps.push([x, quay + 0.085]);
  }
  for (const x of [-0.38, 0.02, 0.35]) {
    sheet.disc(x, ground + 0.03, 0.013, 0.013, 1);
    lamps.push([x, ground + 0.03]);
  }

  for (let i = 0; i < 16; i++) {
    const x = 0.84 + i * 0.062 + 0.03 * scatter(i + 40);
    sheet.line(x, 0.02, x, 0.07 + 0.07 * scatter(i + 60), 0, 0.3);
  }
  sheet.rect(0.7, 0, 3, 0.022, 0.4);
}

function drawSunset(sheet: Sheet): void {
  sheet.poly(
    [
      [-2.6, 0], [-2.1, 0.03], [-1.7, 0.055], [-1.35, 0.085], [-1.05, 0.075],
      [-0.75, 0.1], [-0.45, 0.075], [-0.2, 0.08], [-0.2, 0],
    ],
    0.24,
  );
  sheet.rect(-1.05, 0, -0.25, 0.02, 0.62);

  sheet.rect(0.35, 0.3, 0.45, 0.67, 0.62);
  sheet.rect(0.335, 0.66, 0.465, 0.68, 0.95);
  ironBelfry(sheet, 0.4, 0.68, 0.04, 0.95);

  tallTower(sheet, 0.12, 0.085, {
    left: 0.4, middle: 0.68, right: 0.95, opening: 0, trim: 1, dome: 0.95,
  });

  sheet.rect(0.085, 0.12, 0.34, 0.6, 0.5);
  sheet.poly([[0.07, 0.6], [0.2, 0.715], [0.355, 0.6]], 0.95);

  const houses: readonly (readonly [number, number, number, number])[] = [
    [0.02, 0.17, 0.4, 0.14],
    [0.17, 0.3, 0.5, 0.22],
    [0.3, 0.47, 0.41, 0.12],
    [0.47, 0.68, 0.53, 0.2],
    [0.68, 0.84, 0.39, 0.14],
    [0.84, 1.0, 0.49, 0.26],
    [1.12, 1.3, 0.41, 0.16],
    [1.3, 1.52, 0.33, 0.24],
    [1.52, 1.7, 0.42, 0.14],
    [1.7, 1.95, 0.31, 0.22],
    [1.95, 2.2, 0.38, 0.14],
    [2.2, 2.5, 0.28, 0.2],
    [2.5, 2.9, 0.34, 0.15],
  ];
  sheet.rect(1.0, 0.12, 1.12, 0.62, (x) => (x > 1.07 ? 0.85 : 0.5));
  for (let i = 0; i < 4; i++) sheet.rect(0.99 + i * 0.037, 0.62, 1.01 + i * 0.037, 0.65, 0.95);

  houses.forEach(([x0, x1, top, wall]) => {
    sheet.rect(x0, 0.08, x1, top, wall);
    sheet.rect(x1 - 0.028, 0.08, x1, top, 0.72);
    sheet.rect(x0 - 0.006, top - 0.016, x1 + 0.006, top + 0.004, 0.95);
    sheet.windows(x0 + 0.02, 0.14, x1 - 0.035, top - 0.02, 0.9, 0.84);
  });
  palm(sheet, 0.74, 0.1, 0.2, 0.95);
  palm(sheet, 1.6, 0.1, 0.22, 0.95);
  palm(sheet, 1.82, 0.1, 0.18, 0.95);

  const rock: Point[] = [[-0.4, 0], [-0.3, 0.03], [-0.2, 0.045], [-0.14, 0.09], [-0.08, 0.13]];
  for (let i = 0; i <= 38; i++) rock.push([0.02 + i * 0.08, 0.1 + 0.035 * scatter(i + 9)]);
  rock.push([3.2, 0]);
  sheet.poly(rock, (x, y) => 0.8 + 0.2 * Math.sin(x * 48 + Math.sin(y * 70) * 2.4));
}

export function printSkyline(asked: SkylinePlacement): Skyline {
  const place = {
    ...asked,
    x: (Math.floor(asked.x / asked.cellWidth) + 0.5) * asked.cellWidth,
  };
  const { columns, rows, cellHeight, horizon, height } = place;
  const sheet = new Sheet(place);
  const lampPoints: Point[] = [];
  const night = place.view === "night";
  if (night) drawNight(sheet, lampPoints);
  else drawSunset(sheet);

  const size = columns * rows;
  const tone = new Float32Array(size);
  const cover = new Float32Array(size);
  const parts = new Float32Array(size * SHAPE_SIZE);
  const partCover = new Float32Array(size * SHAPE_SIZE);
  const perPart = (FINE_X * FINE_Y) / SHAPE_SIZE;
  const lastRow = Math.min(rows, Math.ceil(horizon / cellHeight) + 1);

  for (let row = 0; row < lastRow; row++) {
    for (let fineRow = 0; fineRow < FINE_Y; fineRow++) {
      const partRow = Math.floor((fineRow * SHAPE_ROWS) / FINE_Y);
      const line = (row * FINE_Y + fineRow) * sheet.width;
      for (let fine = 0; fine < sheet.width; fine++) {
        const ink = sheet.ink[line + fine];
        if (ink < 0) continue;
        const cell = row * columns + Math.floor(fine / FINE_X);
        const partColumn = Math.floor(((fine % FINE_X) * SHAPE_COLUMNS) / FINE_X);
        const part = cell * SHAPE_SIZE + partRow * SHAPE_COLUMNS + partColumn;
        parts[part] += ink / perPart;
        partCover[part] += 1 / perPart;
        tone[cell] += ink / (FINE_X * FINE_Y);
        cover[cell] += 1 / (FINE_X * FINE_Y);
      }
    }
  }

  const base = night ? 0.17 : 0.12;
  const half = night ? 0.098 : 0.085;
  const floor = base + (1 - base) * BELL_FLOOR;
  const ceiling = base + (1 - base) * BELL_CEILING;
  return {
    tone,
    cover,
    parts,
    partCover,
    lamps: lampPoints.map(([x, y]) => ({ x: place.x + x * height, y: horizon - y * height })),
    shore: night ? 0 : place.x - 0.4 * height,
    belfry: {
      x: place.x - half * height,
      y: horizon - ceiling * height,
      width: half * 2 * height,
      height: (ceiling - floor) * height,
    },
  };
}

export const SAIL: readonly string[] = ["  |\\  ", " /| \\ ", "/_|__\\", "\\____/"];

const TURNED: Readonly<Record<string, string>> = { "/": "\\", "\\": "/" };

export function sailingLeft(rows: readonly string[]): string[] {
  return rows.map((row) =>
    Array.from(row)
      .reverse()
      .map((mark) => TURNED[mark] ?? mark)
      .join(""),
  );
}

const SAIL_PERIOD = 260;

export function sailAt(seconds: number): { along: number; left: boolean } {
  const phase = (seconds / SAIL_PERIOD) * Math.PI * 2 + 1.9;
  return { along: 0.5 - 0.5 * Math.cos(phase), left: Math.sin(phase) < 0 };
}
