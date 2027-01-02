"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";
import {
  BAYER_8,
  INK_CEILING,
  bayerThreshold,
  ditherLevel,
  measureDotRadii,
} from "@/lib/halftone";
import { COMPACT_WIDTH, FIGURE_SEATS, figureSpan } from "@/lib/ink-figures";
import { InkTravel, travellerFigure, type Stand } from "@/lib/ink-traveller";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const LEVELS = 24;
const RESTING_FRAME = 31;
const COMPACT_RESTING_FRAME = 48;
const GONE: Stand = { x: 0, y: 0, radius: 1, presence: 0 };

export type TravelStop =
  | { kind: "away" }
  | { kind: "seat" }
  | { kind: "stand"; figure: string; panel: string; sent?: boolean }
  | { kind: "sea" };

function standIn(panelId: string): Stand | null {
  const panel = document.getElementById(panelId);
  const place = panel?.querySelector<HTMLElement>("[data-ink-stand]");
  if (!panel || !place) return null;
  const width = place.offsetWidth;
  const height = place.offsetHeight;
  if (width < 40 || height < 40) return null;
  let x = width / 2;
  let y = height / 2;
  for (let box: HTMLElement | null = place; box && box !== panel; ) {
    x += box.offsetLeft;
    y += box.offsetTop;
    const next: HTMLElement | null = box.offsetParent instanceof HTMLElement ? box.offsetParent : null;
    for (let at: HTMLElement | null = box.parentElement; at && at !== next; at = at.parentElement) y -= at.scrollTop;
    if (next && next !== panel) y -= next.scrollTop;
    box = next;
  }
  return {
    x,
    y,
    radius: Math.min(width, height) / 2.15,
    presence: 1,
  };
}

function seatOf(id: string, width: number, height: number): Stand | null {
  const seats = FIGURE_SEATS[id];
  if (!seats) return null;
  const compact = width <= COMPACT_WIDTH;
  const seat = compact ? seats.compact : seats.wide;
  return {
    x: (seat.x / 100) * width,
    y: (seat.y / 100) * height,
    radius: figureSpan(width, height, compact) / 2,
    presence: 0,
  };
}

export function InkTraveller({ stop }: { stop: TravelStop }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const travel = useRef(new InkTravel());
  const figureId = useRef<string | null>(null);
  const lastKind = useRef<TravelStop["kind"]>("away");
  const wake = useRef<() => void>(() => {});
  const still = useStableReducedMotion();
  const { theme } = useTheme();

  const kind = stop.kind;
  const figure = stop.kind === "stand" ? stop.figure : null;
  const panel = stop.kind === "stand" ? stop.panel : null;
  const sent = stop.kind === "stand" && stop.sent === true;

  useEffect(() => {
    const surface = canvasRef.current?.parentElement;
    if (!surface) return;
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    const engine = travel.current;
    const came = lastKind.current;
    lastKind.current = kind;

    if (kind === "stand" && figure && panel) {
      const shape = travellerFigure(figure);
      const goal = standIn(panel);
      if (!shape) return;
      if (!goal) {
        figureId.current = null;
        if (still) engine.settle(shape, GONE);
        else engine.send(shape, { ...engine.stand, presence: 0 });
      } else if (still) {
        figureId.current = figure;
        engine.settle(shape, sent ? { ...goal, presence: 0 } : goal);
      } else if (sent) {
        figureId.current = null;
        engine.send(shape, { x: width * 1.1, y: -height * 0.2, radius: goal.radius * 0.7, presence: 0 });
      } else if (figureId.current !== figure || came !== kind) {
        const origin = came === "seat" ? seatOf(figure, width, height) : null;
        figureId.current = figure;
        engine.send(shape, goal, origin ? { ...origin, presence: 0.8 } : undefined);
      }
    } else if (figureId.current) {
      const shape = travellerFigure(figureId.current);
      const end =
        kind === "sea"
          ? { x: width * 0.52, y: height * 0.64, radius: 10, presence: 0 }
          : seatOf(figureId.current, width, height);
      if (shape) {
        if (still || !end || kind === "away") {
          engine.settle(shape, GONE);
        } else {
          engine.send(shape, end, undefined, -1);
        }
      }
      figureId.current = null;
    }
    wake.current();
  }, [kind, figure, panel, sent, still]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !surface || !context) return;
    const engine = travel.current;
    const glowing = theme === "dark";
    const gaze = { x: 0, y: 0 };
    const look = { x: 0, y: 0 };
    let radii: number[] = [];
    let radiiFor = 0;
    let frame = 0;
    let last = 0;

    const paint = (now: number) => {
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const cell = width <= COMPACT_WIDTH ? 4 : 7;
      if (radiiFor !== cell * ratio) {
        radiiFor = cell * ratio;
        radii = measureDotRadii(cell * ratio, LEVELS, INK_CEILING).map((r) => r / ratio);
      }
      const ink = getComputedStyle(canvas).color;
      const rows = new Map<number, number[]>();
      engine.print(cell, still ? 0 : now / 1000, gaze, glowing, ({ column, row, tone }) => {
        if (column < 0 || row < 0) return;
        const level = ditherLevel(tone, LEVELS, bayerThreshold(BAYER_8, column, row));
        if (level <= 0) return;
        const points = rows.get(level);
        if (points) points.push((column + 0.5) * cell, (row + 0.5) * cell);
        else rows.set(level, [(column + 0.5) * cell, (row + 0.5) * cell]);
      });
      context.fillStyle = ink;
      for (const [level, points] of rows) {
        const radius = radii[level] ?? 0;
        context.beginPath();
        for (let i = 0; i < points.length; i += 2) {
          context.moveTo(points[i] + radius, points[i + 1]);
          context.arc(points[i], points[i + 1], radius, 0, Math.PI * 2);
        }
        context.fill();
      }
    };

    const step = (now: number) => {
      frame = 0;
      const pause = surface.clientWidth <= COMPACT_WIDTH ? COMPACT_RESTING_FRAME : RESTING_FRAME;
      if (!engine.travelling && now - last < pause) {
        frame = requestAnimationFrame(step);
        return;
      }
      const dt = last > 0 ? Math.min(0.064, (now - last) / 1000) : 0;
      last = now;
      engine.step(dt);
      gaze.x += (look.x - gaze.x) * Math.min(1, dt * 5);
      gaze.y += (look.y - gaze.y) * Math.min(1, dt * 5);
      paint(now);
      if (engine.visible) frame = requestAnimationFrame(step);
      else last = 0;
    };

    const start = () => {
      if (still) paint(0);
      else if (!frame) frame = requestAnimationFrame(step);
    };
    wake.current = start;

    const follow = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      look.x = (event.clientX / window.innerWidth) * 2 - 1;
      look.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    const settle = () => {
      if (panel && figureId.current) {
        const place = standIn(panel);
        if (place) engine.move(place);
      }
      start();
    };
    const resize = new ResizeObserver(settle);
    resize.observe(surface);
    surface.addEventListener("scroll", settle, { capture: true, passive: true });
    if (!still) window.addEventListener("pointermove", follow, { passive: true });
    start();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      surface.removeEventListener("scroll", settle, { capture: true });
      window.removeEventListener("pointermove", follow);
      wake.current = () => {};
    };
  }, [theme, still, panel]);

  return <canvas ref={canvasRef} className="ink-traveller" aria-hidden="true" />;
}
