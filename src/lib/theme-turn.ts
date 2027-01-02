import { CLEAR_SECONDS, FILL_SECONDS, dotAt, inkSheet, type InkSheet } from "./theme-ink.ts";

export type ThemeName = "light" | "dark";

const SETTLE_FRAMES = 2;
const WHOLE = 0.749;

let turning = false;
let wish: { next: ThemeName; apply: () => void } | null = null;

function print(
  context: CanvasRenderingContext2D,
  sheet: InkSheet,
  progress: number,
  clearing: boolean,
): void {
  const { columns, rows, cell, order } = sheet;
  context.beginPath();
  for (let row = 0; row < rows; row++) {
    let solidFrom = -1;
    for (let column = 0; column <= columns; column++) {
      const dot =
        column < columns ? dotAt(order[row * columns + column], progress, clearing) : 0;
      if (dot >= WHOLE) {
        if (solidFrom < 0) solidFrom = column;
        continue;
      }
      if (solidFrom >= 0) {
        context.rect(solidFrom * cell, row * cell, (column - solidFrom) * cell, cell);
        solidFrom = -1;
      }
      const radius = dot * cell;
      if (radius < 0.3) continue;
      const x = (column + 0.5) * cell;
      const y = (row + 0.5) * cell;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
  context.fill();
}

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

async function sweep(seconds: number, draw: (progress: number) => void): Promise<void> {
  const start = await frame();
  for (let now = start; ; now = await frame()) {
    const progress = Math.min(1, (now - start) / 1000 / seconds);
    draw(progress);
    if (progress >= 1) return;
  }
}

export async function turnTheme(
  next: ThemeName,
  origin: { x: number; y: number },
  apply: () => void,
): Promise<void> {
  if (turning) {
    wish = { next, apply };
    return;
  }
  const root = document.documentElement;
  if (root.classList.contains(next)) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    return;
  }

  turning = true;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const sheet = inkSheet(width, height, width <= 760 ? 10 : 14, origin, next === "light");
  canvas.className = "theme-ink";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.scale(ratio, ratio);
  context.fillStyle = token("--foreground");
  document.body.appendChild(canvas);

  const draw = (clearing: boolean) => (progress: number) => {
    context.clearRect(0, 0, width, height);
    print(context, sheet, progress, clearing);
  };
  try {
    await sweep(FILL_SECONDS, draw(false));
    root.classList.add("theme-turning");
    apply();
    for (let i = 0; i < SETTLE_FRAMES; i++) await frame();
    context.fillStyle = token("--background");
    await sweep(CLEAR_SECONDS, draw(true));
  } finally {
    canvas.remove();
    root.classList.remove("theme-turning");
    turning = false;
  }
  const waiting = wish;
  wish = null;
  if (waiting) await turnTheme(waiting.next, origin, waiting.apply);
}
