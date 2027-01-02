"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";
import { PRINT_SECONDS, dryHeat, inkDot, printedDot } from "@/lib/picture-print";
import { getPeekScreenImage, type ProductScreen } from "@/lib/product-screens";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const CELL = 9;
const HAND = 78;
const PRINT_DELAY = 60;

function luminanceOf(image: HTMLImageElement, columns: number, rows: number): Float32Array<ArrayBuffer> {
  const sample = document.createElement("canvas");
  sample.width = columns;
  sample.height = rows;
  const context = sample.getContext("2d", { willReadFrequently: true });
  const light = new Float32Array(columns * rows);
  if (!context) return light;
  context.drawImage(image, 0, 0, columns, rows);
  const pixels = context.getImageData(0, 0, columns, rows).data;
  for (let i = 0; i < light.length; i++) {
    light[i] =
      (pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114) / 255;
  }
  return light;
}

export function PrintedPicture({
  projectId,
  screen,
  isActive,
  from,
}: {
  projectId: string;
  screen: ProductScreen;
  isActive: boolean;
  from: "left" | "right";
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const picture = getPeekScreenImage(projectId, screen);
  const still = useStableReducedMotion();
  const { theme } = useTheme();

  useEffect(() => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    const frameBox = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!image || !canvas || !frameBox || !context || !isActive || still) return;
    frameBox.dataset.printing = "true";
    const glowing = theme === "dark";
    let frame = 0;
    let last = 0;
    let started = 0;
    let done = false;
    let cancelled = false;
    let width = 0;
    let height = 0;
    let columns = 0;
    let rows = 0;
    let light = new Float32Array(0);
    let heat = new Float32Array(0);
    let sheet: CanvasPattern | null = null;

    const measure = () => {
      width = image.clientWidth;
      height = image.clientHeight;
      if (width < 2 || height < 2) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      light = luminanceOf(image, columns, rows);
      heat = new Float32Array(columns * rows);
      const print = document.createElement("canvas");
      print.width = canvas.width;
      print.height = canvas.height;
      print.getContext("2d")?.drawImage(image, 0, 0, print.width, print.height);
      sheet = context.createPattern(print, "no-repeat");
      sheet?.setTransform(new DOMMatrix().scale(width / print.width, height / print.height));
    };

    const arrive = (progress: number) => {
      if (!sheet) return;
      const style = getComputedStyle(canvas);
      const ink = new Path2D();
      const colour = new Path2D();
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const along = column / columns;
          const distance =
            Math.hypot(from === "left" ? along : 1 - along, (row / rows - 0.5) * 0.7) / 1.06;
          const dot = printedDot(progress, distance, light[row * columns + column], glowing);
          const radius = dot.radius * CELL;
          if (radius < 0.25) continue;
          const x = (column + 0.5) * CELL;
          const y = (row + 0.5) * CELL;
          const path = dot.colour ? colour : ink;
          path.moveTo(x + radius, y);
          path.arc(x, y, radius, 0, Math.PI * 2);
        }
      }
      context.fillStyle = style.color;
      context.fill(ink);
      context.fillStyle = sheet;
      context.fill(colour);
    };

    const touch = (): boolean => {
      const style = getComputedStyle(canvas);
      const paper = new Path2D();
      const ink = new Path2D();
      let wet = false;
      for (let at = 0; at < heat.length; at++) {
        const warm = Math.min(1, heat[at] * 1.6);
        if (warm <= 0) continue;
        wet = true;
        const x = ((at % columns) + 0.5) * CELL;
        const y = (Math.floor(at / columns) + 0.5) * CELL;
        const cover = warm * 0.75 * CELL;
        paper.moveTo(x + cover, y);
        paper.arc(x, y, cover, 0, Math.PI * 2);
        const radius = inkDot(light[at], glowing) * CELL * warm;
        ink.moveTo(x + radius, y);
        ink.arc(x, y, radius, 0, Math.PI * 2);
      }
      context.fillStyle = style.borderColor;
      context.fill(paper);
      context.fillStyle = style.color;
      context.fill(ink);
      return wet;
    };

    const step = (now: number) => {
      frame = 0;
      const dt = last > 0 ? Math.min(0.064, (now - last) / 1000) : 0;
      last = now;
      context.clearRect(0, 0, width, height);
      if (!done) {
        if (!started) started = now;
        const progress = (now - started) / 1000 / PRINT_SECONDS;
        arrive(progress);
        if (progress >= 1) {
          done = true;
          delete frameBox.dataset.printing;
        }
        frame = requestAnimationFrame(step);
        return;
      }
      for (let at = 0; at < heat.length; at++) heat[at] = dryHeat(heat[at], dt);
      if (touch()) frame = requestAnimationFrame(step);
      else last = 0;
    };

    const rub = (event: PointerEvent) => {
      if (!done || event.pointerType === "touch") return;
      const box = image.getBoundingClientRect();
      const px = event.clientX - box.left;
      const py = event.clientY - box.top;
      for (let row = Math.max(0, Math.floor((py - HAND) / CELL)); row < Math.min(rows, (py + HAND) / CELL); row++) {
        for (let column = Math.max(0, Math.floor((px - HAND) / CELL)); column < Math.min(columns, (px + HAND) / CELL); column++) {
          const near = 1 - Math.hypot((column + 0.5) * CELL - px, (row + 0.5) * CELL - py) / HAND;
          const at = row * columns + column;
          if (near > heat[at]) heat[at] = near;
        }
      }
      if (!frame) frame = requestAnimationFrame(step);
    };

    const begin = async () => {
      try {
        await image.decode();
      } catch {
        delete frameBox.dataset.printing;
        return;
      }
      if (cancelled) return;
      measure();
      if (!sheet) {
        delete frameBox.dataset.printing;
        return;
      }
      await new Promise((resolve) => window.setTimeout(resolve, PRINT_DELAY));
      if (!cancelled) frame = requestAnimationFrame(step);
    };
    void begin();

    const resize = new ResizeObserver(() => {
      if (done) measure();
    });
    resize.observe(image);
    image.addEventListener("pointermove", rub, { passive: true });
    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      image.removeEventListener("pointermove", rub);
      context.clearRect(0, 0, width, height);
      delete frameBox.dataset.printing;
    };
  }, [isActive, still, theme, from]);

  return (
    <div className="printed-picture">
      <img
        ref={imageRef}
        src={picture.src}
        srcSet={picture.srcSet}
        sizes="(max-width: 760px) 100vw, 62vw"
        alt={screen.alt}
        width={screen.width}
        height={screen.height}
        loading={isActive ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        fetchPriority={isActive ? "high" : undefined}
        className="printed-picture__image"
      />
      <canvas ref={canvasRef} className="printed-picture__ink" aria-hidden="true" />
    </div>
  );
}
