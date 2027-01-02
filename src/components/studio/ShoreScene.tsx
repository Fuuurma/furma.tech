"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { useTheme } from "@/components/ThemeProvider";
import {
  BAYER_8,
  INK_CEILING,
  bayerThreshold,
  ditherLevel,
  measureDotRadii,
} from "@/lib/halftone";
import { Shore, type ShoreOptions, type ShoreTouch } from "@/lib/shore";
import { turnTheme } from "@/lib/theme-turn";
import { clearType, type TypeClearing } from "@/lib/type-clearing";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const DEPTH = 1.7;
const LEVELS = 24;
const FRAME = 1000 / 36;
const RESERVE_EVERY = 10;
const DRAG_START = 4;

export type ShoreView = (
  width: number,
  height: number,
  night: boolean,
) => Omit<ShoreOptions, "columns" | "rows" | "night" | "risen"> & { cell: number };

interface Press {
  touch: ShoreTouch;
  boat: Shore["boats"][number] | null;
  x: number;
  y: number;
  moved: boolean;
}

const CURSORS: Partial<Record<ShoreTouch, string>> = {
  body: "grab",
  boat: "grab",
  kite: "grab",
  parasol: "pointer",
  walker: "pointer",
  dog: "pointer",
  bell: "pointer",
  town: "pointer",
};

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

const readInk = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim();

export function ShoreScene({
  surfaceRef,
  view,
  isActive = true,
  interactive = true,
}: {
  surfaceRef: RefObject<HTMLElement | null>;
  view: ShoreView;
  isActive?: boolean;
  interactive?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shoreRef = useRef<Shore | null>(null);
  const activeRef = useRef(isActive);
  const wakeRef = useRef<() => void>(() => {});
  const still = useStableReducedMotion();
  const { theme, setTheme } = useTheme();
  const night = theme === "dark";
  const [said, setSaid] = useState("");

  const turnDay = useEffectEvent((origin: { x: number; y: number }) => {
    const next = night ? "light" : "dark";
    void turnTheme(next, origin, () => setTheme(next));
  });
  const readView = useEffectEvent(view);

  useEffect(() => {
    activeRef.current = isActive;
    wakeRef.current();
  }, [isActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !surface || !context) return;

    let shore: Shore | null = null;
    let stamps: Uint32Array[] = [];
    let image: ImageData | null = null;
    let pixels = new Uint32Array(0);
    let printed = new Uint8Array(0);
    let keep = new Float32Array(0);
    let cell = 5;
    let dot = 5;
    let frame = 0;
    let last = 0;
    let count = 0;
    let clearing: TypeClearing | null = null;
    let inkColour = "";
    let onScreen = true;
    let turned = false;
    let press: Press | null = null;
    let wake = { x: 0, y: 0 };

    const place = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: (event.clientX - box.left) / cell, y: (event.clientY - box.top) / cell };
    };

    const paint = () => {
      if (!shore || !image) return;
      const { columns, rows } = shore;
      if (count % RESERVE_EVERY === 0) {
        clearing = clearType(surface, columns, rows, cell, keep, clearing);
        shore.perches = clearing?.perches ?? [];
      }
      count += 1;
      const tone = shore.print();
      const width = image.width;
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
          const stamp = stamps[level];
          for (let line = 0; line < dot; line++) {
            const to = (row * dot + line) * width + column * dot;
            for (let step = 0; step < dot; step++) pixels[to + step] = stamp[line * dot + step];
          }
        }
      }
      if (foot >= top) context.putImageData(image, 0, 0, 0, top * dot, width, (foot - top + 1) * dot);
    };

    const build = () => {
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      if (width < 40 || height < 40) return;
      const plan = readView(width, height, night);
      const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      dot = Math.max(2, Math.round(plan.cell * ratio));
      cell = dot / ratio;
      const columns = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);
      const scale = (value: number) => value / cell;
      shore = new Shore({
        columns,
        rows,
        night,
        horizon: Math.round(scale(plan.horizon)),
        church: { x: scale(plan.church.x), height: scale(plan.church.height) },
        body: { x: scale(plan.body.x), y: scale(plan.body.y), radius: scale(plan.body.radius) },
        fleet: plan.fleet,
        roam: plan.roam && { left: scale(plan.roam.left), top: scale(plan.roam.top), foot: scale(plan.roam.foot) },
        beach: plan.beach && { kite: { x: scale(plan.beach.kite.x), y: scale(plan.beach.kite.y) } },
        risen: still || shore !== null,
      });
      shoreRef.current = shore;
      canvas.width = columns * dot;
      canvas.height = rows * dot;
      canvas.style.width = `${columns * cell}px`;
      canvas.style.height = `${rows * cell}px`;
      image = context.createImageData(canvas.width, canvas.height);
      pixels = new Uint32Array(image.data.buffer);
      printed = new Uint8Array(columns * rows);
      keep = new Float32Array(columns * rows).fill(1);
      inkColour = readInk();
      stamps = dotStamps(dot, inkColour);
      count = 0;
      clearing = null;
      paint();
    };

    const tick = (now: number) => {
      frame = 0;
      if (!shore || !onScreen || !activeRef.current) {
        last = 0;
        return;
      }
      if (now - last >= FRAME - 2) {
        shore.step(last > 0 ? Math.min(0.05, (now - last) / 1000) : 0);
        last = now;
        paint();
        if (shore.body.setting && shore.sunk && !turned) {
          turned = true;
          const box = canvas.getBoundingClientRect();
          turnDay({ x: box.left + shore.body.x * cell, y: box.top + shore.horizon * cell });
        }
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

    const onMove = (event: PointerEvent) => {
      if (!shore) return;
      const at = place(event);
      if (event.pointerType !== "touch" || press) shore.hand = at;
      if (press) {
        if (Math.hypot(at.x - press.x, at.y - press.y) > DRAG_START) press.moved = true;
        if (press.touch === "body" && press.moved) {
          shore.body.held = true;
          shore.body.x = at.x;
          shore.body.y = Math.min(at.y, shore.horizon + shore.body.radius * 1.2);
        }
        if (press.touch === "kite" && press.moved && shore.beach) {
          const { kite } = shore.beach;
          kite.held = true;
          kite.vx = (at.x - kite.x) * 9;
          kite.x = at.x;
          kite.y = Math.min(at.y, shore.horizon - 2);
        }
        if (press.touch === "sand") shore.beach?.scratch(wake.x, wake.y, at.x, at.y);
        if (press.boat && press.moved) {
          const way = at.x - press.boat.x;
          if (Math.abs(way) > 0.6) press.boat.heading = way > 0 ? 1 : -1;
          press.boat.held = true;
          press.boat.x += way * 0.35;
          press.boat.gust = Math.min(1, press.boat.gust + Math.abs(way) * 0.02);
        }
      }
      if (at.y >= shore.horizon && !shore.beach?.isSand(at.x, at.y)) {
        const speed = Math.hypot(at.x - wake.x, at.y - wake.y);
        if (speed > 0.8) shore.disturb(at.x, at.y, -Math.min(press ? 0.8 : 0.32, speed * 0.05), press ? 5 : 3.5);
      }
      wake = at;
      const shape = press?.moved && (press.touch === "body" || press.touch === "kite" || press.boat) ? "grabbing" : CURSORS[shore.touches(at.x, at.y)];
      surface.style.cursor = shape ?? "";
    };

    const onDown = (event: PointerEvent) => {
      if (!shore || event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest("a, button, input")) return;
      const at = place(event);
      const touch = shore.touches(at.x, at.y);
      press = { touch, boat: touch === "boat" ? shore.boatAt(at.x, at.y) : null, ...at, moved: false };
      wake = at;
      if (touch === "body" || touch === "boat" || touch === "kite") setHold(true);
    };

    const onUp = (event: PointerEvent) => {
      if (!shore || !press) return;
      const { touch, boat, moved, x, y } = press;
      press = null;
      requestAnimationFrame(() => setHold(false));
      if (event.pointerType === "touch") shore.hand = null;
      if (boat) boat.held = false;
      shore.body.held = false;
      const { beach } = shore;
      if (beach) beach.kite.held = false;
      if (event.type === "pointercancel") return;
      if (touch === "body") {
        if (!moved || shore.body.y > shore.horizon - shore.body.radius * 0.5) shore.body.setting = true;
        return;
      }
      if (moved) return;
      if (touch === "boat" && boat) shore.blow(boat);
      else if (touch === "kite" && beach) beach.kite.spin = 1;
      else if (touch === "sand") beach?.throwTo(x, y);
      else if (touch === "dog" && beach) beach.dog.joy = 1.6;
      else if (touch === "walker") {
        const walker = beach?.walkerAt(x, y);
        if (walker) walker.joy = 1.6;
      } else if (touch === "parasol") {
        const parasol = beach?.parasolAt(x, y);
        if (parasol) parasol.wants = parasol.wants > 0.5 ? 0 : 1;
      } else if (touch === "bell") shore.toll();
      else if (touch === "sea") shore.splash(x, y);
      else if (touch === "town") shore.flock(x, y);
      else if (shore.night) shore.shoot(x, y);
      else shore.flock(x, y);
    };

    const onLeave = () => {
      if (shore && !press) shore.hand = null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (press && (press.touch === "body" || press.touch === "boat" || press.touch === "kite")) event.preventDefault();
    };

    build();
    start();
    const resize = new ResizeObserver(() => {
      build();
      start();
    });
    resize.observe(surface);
    const themed = new MutationObserver(() => {
      if (readInk() === inkColour) return;
      build();
      start();
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
    });
    sight.observe(surface);
    let density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const onDensity = () => {
      density.removeEventListener("change", onDensity);
      density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      density.addEventListener("change", onDensity);
      build();
      start();
    };
    density.addEventListener("change", onDensity);
    if (interactive && !still) {
      surface.addEventListener("pointermove", onMove);
      surface.addEventListener("pointerdown", onDown);
      surface.addEventListener("pointerleave", onLeave);
      surface.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    }
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
      themed.disconnect();
      density.removeEventListener("change", onDensity);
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
  }, [surfaceRef, night, still, interactive]);

  const ring = () => {
    shoreRef.current?.toll();
    setSaid("Ding, dong.");
    window.setTimeout(() => setSaid(""), 1500);
  };
  const sink = () => {
    const shore = shoreRef.current;
    if (!shore) return;
    if (still) setTheme(night ? "light" : "dark");
    else shore.body.setting = true;
  };

  return (
    <>
      <canvas ref={canvasRef} className="shore" aria-hidden="true" />
      {interactive ? (
        <div className="shore__keys">
          <button type="button" onClick={ring}>
            Ring the church bell
          </button>
          <button type="button" onClick={sink}>
            {night ? "Bring the sun up" : "Put the sun down"}
          </button>
          <span role="status">{said}</span>
        </div>
      ) : null}
    </>
  );
}
