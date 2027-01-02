"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { WordSwarm, wordShape, type WordShape } from "@/lib/ink-word";
import { COMPACT_WIDTH } from "@/lib/ink-figures";

const DOTS = { wide: 2800, compact: 1500 } as const;
const ARRIVE_DELAY = 260;

function shapeOf(span: HTMLElement, field: HTMLElement, dots: number): WordShape | null {
  const box = span.getBoundingClientRect();
  const frame = field.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) return null;
  const style = getComputedStyle(span);
  const width = Math.ceil(box.width) + 24;
  const height = Math.ceil(box.height * 1.3);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.letterSpacing = style.letterSpacing;
  const text = span.textContent ?? "";
  const metrics = context.measureText(text);
  const ascent = metrics.fontBoundingBoxAscent;
  const baseline = (box.height - ascent - metrics.fontBoundingBoxDescent) / 2 + ascent;
  const rise = Math.ceil(box.height * 0.1);
  context.fillText(text, 12, baseline + rise);
  const pixels = context.getImageData(0, 0, width, height).data;
  return wordShape(
    (x, y) => pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] / 255,
    { left: box.left - frame.left - 12, top: box.top - frame.top - rise, width, height },
    dots,
  );
}

export function InkWord({ word, isActive }: { word: string; isActive: boolean }) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const swarm = useRef<WordSwarm | null>(null);
  const shown = useRef(false);

  useEffect(() => {
    const span = spanRef.current;
    const canvas = canvasRef.current;
    const field = canvas?.closest<HTMLElement>(".plastic-ink-field");
    const context = canvas?.getContext("2d");
    if (!span || !canvas || !field || !context) return;
    if (!isActive) {
      shown.current = false;
      span.dataset.ink = "loose";
      canvas.dataset.ink = "rest";
      return;
    }

    let frame = 0;
    let last = 0;
    let ended = false;
    let delay = 0;
    const width = field.clientWidth;
    const height = field.clientHeight;
    const dots = width <= COMPACT_WIDTH ? DOTS.compact : DOTS.wide;
    if (swarm.current?.size !== dots) {
      swarm.current = new WordSwarm(dots);
      shown.current = false;
    }
    const cloud = swarm.current;

    const draw = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const wide = Math.round(width * ratio);
      const tall = Math.round(height * ratio);
      if (canvas.width !== wide) canvas.width = wide;
      if (canvas.height !== tall) canvas.height = tall;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.globalAlpha = cloud.strength;
      context.fillStyle = getComputedStyle(span).color;
      context.beginPath();
      for (let i = 0; i < cloud.size; i++) {
        const radius = cloud.dot(i);
        context.moveTo(cloud.x[i] + radius, cloud.y[i]);
        context.arc(cloud.x[i], cloud.y[i], radius, 0, Math.PI * 2);
      }
      context.fill();
    };

    const step = (now: number) => {
      cloud.step(last > 0 ? (now - last) / 1000 : 1 / 60);
      last = now;
      draw();
      if (cloud.settled) {
        span.dataset.ink = "set";
        canvas.dataset.ink = "rest";
        return;
      }
      frame = requestAnimationFrame(step);
    };

    const gather = () => {
      if (ended) return;
      const shape = shapeOf(span, field, dots);
      if (!shape || shape.count === 0) {
        span.dataset.ink = "set";
        return;
      }
      if (!shown.current) cloud.scatter(width, height);
      shown.current = true;
      cloud.gather(shape);
      draw();
      canvas.dataset.ink = "loose";
      span.dataset.ink = "loose";
      frame = requestAnimationFrame(step);
    };
    span.dataset.ink = "loose";
    if (shown.current) canvas.dataset.ink = "loose";
    if (shown.current) gather();
    else delay = window.setTimeout(() => void document.fonts.ready.then(gather), ARRIVE_DELAY);

    const resize = new ResizeObserver(() => {
      if (field.clientWidth === width && field.clientHeight === height) return;
      if (frame) cancelAnimationFrame(frame);
      shown.current = false;
      span.dataset.ink = "set";
      canvas.dataset.ink = "rest";
    });
    resize.observe(field);
    return () => {
      ended = true;
      window.clearTimeout(delay);
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [word, isActive]);

  return (
    <>
      <canvas ref={canvasRef} className="plastic-index__dots" data-ink="rest" />
      <span className="plastic-index__type-row">
        <span className="plastic-index__pond" data-screen-reserve />
        <span
          ref={spanRef}
          className="plastic-index__word"
          data-ink="loose"
          style={{ "--letters": word.length } as CSSProperties}
        >
          {word}
        </span>
      </span>
    </>
  );
}
