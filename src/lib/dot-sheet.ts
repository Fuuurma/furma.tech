import {
  BAYER_8,
  INK_CEILING,
  bayerThreshold,
  ditherLevel,
  measureDotRadii,
} from "./halftone.ts";

const DEPTH = 1.7;
const LEVELS = 24;

export const readInk = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim();

function dotStamps(size: number, ink: string): Uint32Array[] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const radii = measureDotRadii(size, LEVELS, INK_CEILING * DEPTH);
  return radii.map((radius) => {
    if (!context || radius <= 0) return new Uint32Array(size * size);
    context.clearRect(0, 0, size, size);
    context.fillStyle = ink;
    context.beginPath();
    context.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
    context.fill();
    return new Uint32Array(context.getImageData(0, 0, size, size).data.buffer.slice(0));
  });
}

export class DotSheet {
  private readonly context: CanvasRenderingContext2D;
  private readonly columns: number;
  private readonly rows: number;
  private readonly dot: number;
  private readonly stamps: Uint32Array[];
  private readonly image: ImageData;
  private readonly pixels: Uint32Array;
  private readonly printed: Uint8Array;

  constructor(context: CanvasRenderingContext2D, columns: number, rows: number, dot: number, ink: string) {
    this.context = context;
    this.columns = columns;
    this.rows = rows;
    this.dot = dot;
    this.stamps = dotStamps(dot, ink);
    context.canvas.width = columns * dot;
    context.canvas.height = rows * dot;
    this.image = context.createImageData(columns * dot, rows * dot);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.printed = new Uint8Array(columns * rows);
  }

  print(tone: Float32Array, keep: Float32Array): void {
    const { columns, rows, dot, pixels, printed } = this;
    const width = columns * dot;
    let top = rows;
    let foot = -1;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const at = row * columns + column;
        const ink = tone[at] * keep[at];
        const level = ink < 0.012 ? 0 : ditherLevel(ink, LEVELS, bayerThreshold(BAYER_8, column, row));
        if (level === printed[at]) continue;
        printed[at] = level;
        if (row < top) top = row;
        foot = row;
        const stamp = this.stamps[level];
        for (let line = 0; line < dot; line++) {
          const to = (row * dot + line) * width + column * dot;
          for (let step = 0; step < dot; step++) pixels[to + step] = stamp[line * dot + step];
        }
      }
    }
    if (foot >= top) this.context.putImageData(this.image, 0, 0, 0, top * dot, width, (foot - top + 1) * dot);
  }
}
