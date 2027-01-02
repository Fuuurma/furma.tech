"use client";

import { useEffect, useRef, type RefObject } from "react";
import { DotSheet, readInk } from "@/lib/dot-sheet";
import { Floater, Swell } from "@/lib/swell";
import { clearType, type TypeClearing } from "@/lib/type-clearing";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const FRAME = 1000 / 60;
const CLEAR_EVERY = 12;
const DRAG_START = 5;
const SINK = 0.055;
const TRACKING = -0.02;

interface Layout {
  cell: number;
  size: number;
  horizon: number;
  span: number;
  words: readonly { text: string; line: number }[];
}

function layoutFor(width: number, height: number): Layout {
  if (width < height * 0.85) {
    return {
      cell: 4,
      size: Math.min((width * 0.88) / 2.72, height * 0.22),
      horizon: height * -0.06,
      span: 2.2,
      words: [
        { text: "furma", line: height * 0.42 },
        { text: ".tech", line: height * 0.66 },
      ],
    };
  }
  return {
    cell: 5,
    size: Math.min((width * 0.88) / 4.95, height * 0.56),
    horizon: height * -0.1,
    span: 4,
    words: [{ text: "furma.tech", line: height * 0.62 }],
  };
}

export function FloatingName({
  surfaceRef,
  isActive,
}: {
  surfaceRef: RefObject<HTMLElement | null>;
  isActive: boolean;
}) {
  const seaRef = useRef<HTMLCanvasElement>(null);
  const nameRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(isActive);
  const wakeRef = useRef<() => void>(() => {});
  const still = useStableReducedMotion();

  useEffect(() => {
    activeRef.current = isActive;
    wakeRef.current();
  }, [isActive]);

  useEffect(() => {
    const surface = surfaceRef.current;
    const sea = seaRef.current?.getContext("2d");
    const name = nameRef.current?.getContext("2d");
    const shade = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!surface) return;
    if (!sea || !name || !shade) {
      surface.dataset.name = "plain";
      return;
    }

    let swell: Swell | null = null;
    let sheet: DotSheet | null = null;
    let letters: Floater[] = [];
    let keep = new Float32Array(0);
    let type = new Float32Array(0);
    let clearing: TypeClearing | null = null;
    let cell = 5;
    let ratio = 1;
    let width = 0;
    let height = 0;
    let font = "";
    let ink = "";
    let frame = 0;
    let last = 0;
    let count = 0;
    let risen = still;
    let ended = false;
    let over: Floater | null = null;
    let press: { letter: Floater | null; x: number; y: number; dx: number; dy: number; moved: boolean } | null = null;

    const level = (letter: Floater) => {
      if (!swell) return { at: 0, slope: 0 };
      const z = swell.depthOf(letter.line);
      const reach = (letter.size * 0.2) / cell;
      const column = letter.x / cell;
      const left = swell.surface(column - reach, z);
      const right = swell.surface(column + reach, z);
      const sink = letter.ball ? 0.02 : SINK;
      return {
        at: ((left + right) / 2) * cell + letter.size * sink,
        slope: (right - left) / (reach * 2),
      };
    };

    const stamp = (context: CanvasRenderingContext2D, line: number, outline: number) => {
      for (const letter of letters) {
        if (letter.line !== line) continue;
        context.save();
        context.translate(letter.x, letter.y);
        context.rotate(letter.tilt);
        if (letter.ball) {
          context.beginPath();
          context.arc(0, -letter.size * 0.075, letter.size * 0.078 + outline / 2, 0, Math.PI * 2);
          context.fill();
        } else {
          if (outline) context.strokeText(letter.char, 0, 0);
          context.fillText(letter.char, 0, 0);
        }
        context.restore();
      }
    };

    const float = (context: CanvasRenderingContext2D, scale: number, outline: number) => {
      if (!swell) return;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      context.font = font;
      context.textAlign = "center";
      context.textBaseline = "alphabetic";
      context.fillStyle = ink;
      context.strokeStyle = ink;
      context.lineWidth = outline;
      context.lineJoin = "round";
      swell.fronts.forEach((front, line) => {
        context.globalCompositeOperation = "source-over";
        stamp(context, line, outline);
        context.globalCompositeOperation = "destination-out";
        context.beginPath();
        context.moveTo(0, height);
        front.forEach((row, column) => context.lineTo((column + 0.5) * cell, row * cell));
        context.lineTo(width, height);
        context.fill();
      });
      context.globalCompositeOperation = "source-over";
    };

    const paint = () => {
      if (!swell || !sheet) return;
      const { columns, rows, fronts } = swell;
      if (count % CLEAR_EVERY === 0) clearing = clearType(surface, columns, rows, cell, type, clearing);
      count += 1;
      const tone = swell.print();
      float(shade, 1 / cell, cell * 2.6);
      const mask = shade.getImageData(0, 0, columns, rows).data;
      for (let column = 0; column < columns; column++) {
        for (let row = 0; row < rows; row++) {
          const at = row * columns + column;
          keep[at] = type[at];
          let line = -1;
          for (let i = 0; i < fronts.length; i++) if (row >= fronts[i][column]) line = i;
          const cover = mask[at * 4 + 3] / 255;
          if (cover > 0) keep[at] *= 1 - cover;
          if (line < 0) continue;
          const deep = row - fronts[line][column];
          const from = Math.round(fronts[line][column] - 1 - deep * 1.15);
          if (from < 0) continue;
          const sway = Math.round(
            Math.sin(row * 0.55 + count * 0.07) * (0.6 + deep * 0.09) + (tone[at] - 0.3) * 5,
          );
          const aside = column + sway;
          if (aside < 0 || aside >= columns) continue;
          const mirrored = mask[(from * columns + aside) * 4 + 3] / 255;
          if (mirrored > 0) {
            const strength = mirrored * 0.8 * Math.exp(-deep / (rows * 0.13));
            tone[at] = Math.max(tone[at], tone[at] * 0.4 + strength);
          }
        }
      }
      sheet.print(tone, keep);
      float(name, ratio, 0);
    };

    const build = () => {
      if (ended) return;
      width = surface.clientWidth;
      height = surface.clientHeight;
      if (width < 40 || height < 40) return;
      const layout = layoutFor(width, height);
      ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const dot = Math.max(2, Math.round(layout.cell * ratio));
      cell = dot / ratio;
      const columns = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);
      const night = document.documentElement.classList.contains("dark");
      ink = readInk();
      swell = new Swell({
        columns,
        rows,
        night,
        horizon: layout.horizon / cell,
        lines: layout.words.map(({ line }) => line / cell),
        span: layout.span,
      });
      sheet = new DotSheet(sea, columns, rows, dot, ink);
      sea.canvas.style.width = `${columns * cell}px`;
      sea.canvas.style.height = `${rows * cell}px`;
      name.canvas.width = Math.round(width * ratio);
      name.canvas.height = Math.round(height * ratio);
      shade.canvas.width = columns;
      shade.canvas.height = rows;
      keep = new Float32Array(columns * rows).fill(1);
      type = new Float32Array(columns * rows).fill(1);
      clearing = null;
      count = 0;

      const family = getComputedStyle(surface).fontFamily;
      font = `500 ${layout.size}px ${family}`;
      name.font = font;
      name.letterSpacing = `${TRACKING * layout.size}px`;
      letters = layout.words.flatMap(({ text }, line) => {
        const left = (width - name.measureText(text).width) / 2;
        return [...text].map((char, i) => {
          const before = name.measureText(text.slice(0, i)).width;
          const after = name.measureText(text.slice(0, i + 1)).width;
          return new Floater({
            char,
            line,
            size: layout.size,
            x: left + (before + after) / 2,
            width: after - before,
            wait: 0.1 + (line * 4 + i) * 0.045,
          });
        });
      });
      name.letterSpacing = "0px";
      if (risen) {
        for (const letter of letters) {
          const { at, slope } = level(letter);
          letter.rest(at, slope);
        }
      }
      risen = true;
      over = null;
      press = null;
      paint();
      surface.dataset.name = "afloat";
    };

    const move = (dt: number) => {
      if (!swell) return;
      swell.step(dt);
      for (const letter of letters) {
        const { at, slope } = level(letter);
        const splash = letter.step(dt, at, slope, width);
        if (splash > 0.08) {
          swell.ringAt(letter.x / cell, swell.depthOf(letter.line), splash * (letter.ball ? 0.05 : 0.09));
        }
      }
    };

    const tick = (now: number) => {
      frame = 0;
      if (!activeRef.current || document.hidden) {
        last = 0;
        return;
      }
      if (now - last >= FRAME - 3) {
        const dt = last > 0 ? Math.min(0.05, (now - last) / 1000) : 0;
        last = now;
        const parts = Math.max(1, Math.ceil(dt / 0.012));
        for (let part = 0; part < parts; part++) move(dt / parts);
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (still) paint();
      else if (!frame) frame = requestAnimationFrame(tick);
    };
    wakeRef.current = start;

    const setHold = (held: boolean) => {
      surface.toggleAttribute("data-scroll-hold", held);
      if (held) surface.dataset.state = "open";
      else delete surface.dataset.state;
    };
    const place = (event: PointerEvent) => {
      const box = surface.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const onControl = (event: Event) =>
      event.target instanceof Element && event.target.closest("a, button, input") !== null;
    const find = (x: number, y: number) =>
      letters.find((letter) => letter.ball && letter.holds(x, y)) ??
      letters.find((letter) => letter.holds(x, y)) ??
      null;

    const onMove = (event: PointerEvent) => {
      const at = place(event);
      if (press) {
        if (Math.hypot(at.x - press.x, at.y - press.y) > DRAG_START) press.moved = true;
        if (press.letter && press.moved) {
          press.letter.held = true;
          press.letter.hand = { x: at.x + press.dx, y: at.y + press.dy };
        }
        return;
      }
      if (event.pointerType === "touch") return;
      const found = onControl(event) ? null : find(at.x, at.y);
      if (found && found !== over) found.dunk(0.62);
      over = found;
      surface.style.cursor = found ? "grab" : "";
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || onControl(event)) return;
      const at = place(event);
      const letter = find(at.x, at.y);
      press = {
        letter,
        ...at,
        dx: letter ? letter.x - at.x : 0,
        dy: letter ? letter.y - at.y : 0,
        moved: false,
      };
      if (letter) {
        setHold(true);
        surface.style.cursor = "grabbing";
      }
    };
    const onUp = (event: PointerEvent) => {
      if (!press) return;
      const { letter, moved, x, y } = press;
      press = null;
      requestAnimationFrame(() => setHold(false));
      surface.style.cursor = "";
      if (letter) letter.held = false;
      if (event.type === "pointercancel" || moved || !swell) return;
      if (letter) {
        letter.dunk(3.1);
        swell.ringAt(letter.x / cell, swell.depthOf(letter.line), 0.05);
      } else swell.ring(x / cell, y / cell, 0.075);
    };
    const onLeave = () => {
      over = null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (press?.letter) event.preventDefault();
    };

    void document.fonts.ready.then(() => {
      build();
      start();
    });
    const resize = new ResizeObserver(() => {
      if (!swell || (surface.clientWidth === width && surface.clientHeight === height)) return;
      build();
      start();
    });
    resize.observe(surface);
    const themed = new MutationObserver(() => {
      if (!swell || readInk() === ink) return;
      build();
      start();
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", start);
    if (!still) {
      surface.addEventListener("pointermove", onMove);
      surface.addEventListener("pointerdown", onDown);
      surface.addEventListener("pointerleave", onLeave);
      surface.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    }
    return () => {
      ended = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      themed.disconnect();
      document.removeEventListener("visibilitychange", start);
      surface.removeEventListener("pointermove", onMove);
      surface.removeEventListener("pointerdown", onDown);
      surface.removeEventListener("pointerleave", onLeave);
      surface.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setHold(false);
      surface.style.cursor = "";
      wakeRef.current = () => {};
    };
  }, [surfaceRef, still]);

  return (
    <>
      <canvas ref={seaRef} className="entry-sea" aria-hidden="true" />
      <canvas ref={nameRef} className="entry-sea entry-sea--name" aria-hidden="true" />
    </>
  );
}
