"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

import { InkWord } from "@/components/home/InkWord";
import type { HomeProject } from "@/lib/home-projects";
import { FIGURE_SEATS, FIGURE_SPAN, type InkFigures } from "@/lib/ink-figures";
import { STUDIO_KINDS } from "@/lib/studio-kinds";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const KIND_HOLD = 5600;
const RELEASE_HOLD = 160;
const NAME_DELAY = 190;
const NAME_HOLD = 900;

const FIELD_STYLE = {
  "--figure-wide": `min(${FIGURE_SPAN.wide.width}cqw, ${FIGURE_SPAN.wide.height}cqh, ${FIGURE_SPAN.most}px)`,
  "--figure-compact": `min(${FIGURE_SPAN.compact.width}cqw, ${FIGURE_SPAN.compact.height}cqh, ${FIGURE_SPAN.most}px)`,
} as CSSProperties;

function seatStyle(id: string): CSSProperties {
  const seats = FIGURE_SEATS[id];
  if (!seats) return {};
  return {
    "--seat-x": `${seats.wide.x}%`,
    "--seat-y": `${seats.wide.y}%`,
    "--seat-compact-x": `${seats.compact.x}%`,
    "--seat-compact-y": `${seats.compact.y}%`,
  } as CSSProperties;
}

export function InkProductField({
  projects,
  figures,
  surfaceRef,
  isActive,
  onOpen,
  onContinue,
}: {
  projects: readonly HomeProject[];
  figures: InkFigures;
  surfaceRef: RefObject<HTMLElement | null>;
  isActive: boolean;
  onOpen: (index: number) => void;
  onContinue: () => void;
}) {
  const reduceMotion = useStableReducedMotion();
  const [chosen, setChosen] = useState(-1);
  const [kind, setKind] = useState(0);
  const [named, setNamed] = useState(-1);
  const [described, setDescribed] = useState(0);
  const leaving = useRef<number | null>(null);
  const product = projects[reduceMotion ? chosen : named];
  const detail = projects[described];

  const choose = (index: number) => {
    if (leaving.current !== null) window.clearTimeout(leaving.current);
    leaving.current = null;
    setChosen(index);
  };
  const release = () => {
    if (leaving.current !== null) window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(() => setChosen(-1), RELEASE_HOLD);
  };

  useEffect(
    () => () => {
      if (leaving.current !== null) window.clearTimeout(leaving.current);
    },
    [],
  );

  useEffect(() => {
    figures.enter(isActive);
  }, [figures, isActive]);

  useEffect(() => {
    figures.choose(chosen);
  }, [figures, chosen]);

  useEffect(() => {
    const id = window.setTimeout(
      () => {
        setNamed(chosen);
        if (chosen >= 0) setDescribed(chosen);
      },
      chosen >= 0 ? NAME_DELAY : NAME_HOLD,
    );
    return () => window.clearTimeout(id);
  }, [chosen]);

  useEffect(() => {
    if (!isActive || reduceMotion) return;
    const id = window.setInterval(
      () => setKind((current) => (current + 1) % STUDIO_KINDS.length),
      KIND_HOLD,
    );
    return () => window.clearInterval(id);
  }, [isActive, reduceMotion]);

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface || !isActive || reduceMotion) return;
    const look = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const box = surface.getBoundingClientRect();
      figures.look({
        x: ((event.clientX - box.left) / box.width) * 2 - 1,
        y: ((event.clientY - box.top) / box.height) * 2 - 1,
      });
    };
    const rest = () => figures.look(null);
    surface.addEventListener("pointermove", look, { passive: true });
    surface.addEventListener("pointerleave", rest);
    return () => {
      surface.removeEventListener("pointermove", look);
      surface.removeEventListener("pointerleave", rest);
      rest();
    };
  }, [figures, surfaceRef, isActive, reduceMotion]);

  const kinds = STUDIO_KINDS.map(({ word }) => word).join(", ");
  const still = reduceMotion && !product;
  const word = product ? product.name : still ? kinds : STUDIO_KINDS[kind].word;

  return (
    <div className="plastic-ink-field" style={FIELD_STYLE}>
      <h2 className="plastic-index">
        {reduceMotion ? (
          <span className="plastic-index__type-row" aria-hidden="true">
            <span
              data-screen-reserve
              className={
                still
                  ? "plastic-index__word plastic-index__word--static"
                  : "plastic-index__word"
              }
              style={{ "--letters": word.length } as CSSProperties}
            >
              {word}
            </span>
          </span>
        ) : (
          <span className="plastic-index__ink" aria-hidden="true">
            <InkWord word={word} isActive={isActive} />
          </span>
        )}
        <span
          className="plastic-index__detail"
          data-shown={product ? true : undefined}
          aria-hidden="true"
        >
          {detail ? `${detail.category} · ${detail.status}` : "\u00a0"}
        </span>
        <span className="sr-only">{kinds}.</span>
      </h2>
      <ul className="plastic-ink-list">
        {projects.map((project, index) => (
          <li
            key={project.id}
            className="plastic-ink-seat"
            style={seatStyle(project.id)}
          >
            <button
              type="button"
              className="plastic-ink-product"
              data-chosen={chosen === index || undefined}
              onClick={() => onOpen(index)}
              onPointerMove={(event) => {
                if (event.pointerType === "touch") return;
                if (chosen !== index || leaving.current !== null) choose(index);
              }}
              onPointerLeave={release}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) choose(index);
              }}
              onBlur={release}
            >
              <span className="plastic-ink-product__name">{project.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="plastic-onward" onClick={onContinue}>
        <span data-screen-reserve>Scroll to see each one</span>
        <span className="plastic-onward__drip" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </button>
    </div>
  );
}
