"use client";

/**
 * The project windows float on the index panel's wave — one seat per project.
 *
 * Each window answers the pointer on its own: the distance from the pointer to
 * that card's centre decides how much it tilts toward it, how far it lifts, and
 * how strongly its edge lights. No two cards share a spring, so they never move
 * as one block — the near card answers first and strongest, the far ones trail.
 *
 * The windows are the way into the work: each one is a button that walks the
 * tour to its project, and the card says so with an "Open" line once it is
 * lifted. They take no wheel or touch gesture — the tour keeps those, and the
 * wave keeps the plate around them. The tilt mechanic is the one studied in
 * `furma.bloxs` `3d-card`: an offset from the centre is a degree of rotation
 * per 25px under a 1000px perspective.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import type { HomeProject } from "@/lib/home-projects";
import { clamp, stepSpring, type SpringState } from "@/lib/spring-motion";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

/** Offscreen, so a field with no pointer has every card at rest. */
const NO_POINTER = -10_000;
/** Degrees of tilt a card takes at the far edge of its reach. */
const TILT = 30;
/** How far a card drifts toward the pointer, in px, at its centre. */
const MAGNET = 44;
/** How far a card rises out of the plate when the pointer is on it, in px. */
const LIFT = 260;

type Placement = {
  /** Centre of the card, in % of the stage. */
  x: number;
  y: number;
  /** translateZ in px; negative is further away and reads smaller. */
  depth: number;
  /** Resting tilt, in degrees. */
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  /** How far the card breathes, in px, and how long one breath takes. */
  lift: number;
  breath: number;
  delay: number;
  /** Reach of the pointer's pull, in px, and how hard this card answers. */
  reach: number;
  answer: number;
  /** Where the card sits when the stage is a phone: inside the frame, clear of
      the kind word, so the whole catalogue stays reachable at 390px. */
  compact: { x: number; y: number };
};

const PLACEMENTS: readonly Placement[] = [
  { x: 15, y: 24, depth: 0, rotateX: 9, rotateY: 22, rotateZ: -5, lift: 14, breath: 11, delay: 0, reach: 620, answer: 1, compact: { x: 50, y: 11 } },
  { x: 50, y: 16, depth: -120, rotateX: -8, rotateY: -24, rotateZ: 4, lift: 11, breath: 13, delay: 1.4, reach: 560, answer: 0.85, compact: { x: 18, y: 13 } },
  { x: 85, y: 24, depth: -200, rotateX: 7, rotateY: 17, rotateZ: 5, lift: 10, breath: 15, delay: 2.6, reach: 500, answer: 0.72, compact: { x: 82, y: 13 } },
  { x: 14, y: 53, depth: -280, rotateX: -6, rotateY: -19, rotateZ: -4, lift: 9, breath: 12, delay: 0.8, reach: 470, answer: 0.62, compact: { x: 18, y: 27 } },
  { x: 31, y: 30, depth: -160, rotateX: 8, rotateY: 11, rotateZ: 2, lift: 12, breath: 14, delay: 2, reach: 440, answer: 0.78, compact: { x: 82, y: 28 } },
  { x: 69, y: 30, depth: -90, rotateX: -4, rotateY: -18, rotateZ: -3, lift: 9, breath: 16, delay: 1.1, reach: 480, answer: 0.7, compact: { x: 18, y: 70 } },
  { x: 86, y: 53, depth: -220, rotateX: 6, rotateY: -14, rotateZ: 4, lift: 10, breath: 12, delay: 2.2, reach: 460, answer: 0.66, compact: { x: 82, y: 71 } },
  { x: 30, y: 84, depth: -140, rotateX: -7, rotateY: 18, rotateZ: -2, lift: 11, breath: 15, delay: 0.5, reach: 500, answer: 0.75, compact: { x: 35, y: 83 } },
  { x: 70, y: 84, depth: -60, rotateX: 5, rotateY: -12, rotateZ: 3, lift: 12, breath: 13, delay: 1.8, reach: 520, answer: 0.82, compact: { x: 65, y: 84 } },
];

type Size = { width: number; height: number };

type CardHandle = {
  drift: HTMLDivElement | null;
  button: HTMLButtonElement | null;
  glow: HTMLSpanElement | null;
  open: HTMLSpanElement | null;
  nx: SpringState;
  ny: SpringState;
  near: SpringState;
  focused: boolean;
};

function emptyCardHandle(): CardHandle {
  return {
    drift: null,
    button: null,
    glow: null,
    open: null,
    nx: { value: 0, velocity: 0 },
    ny: { value: 0, velocity: 0 },
    near: { value: 0, velocity: 0 },
    focused: false,
  };
}

function restingTransform(placement: Placement, compact: boolean): string {
  const restTilt = compact ? 0 : 1;
  return `perspective(1000px) translate3d(0px, 0px, ${placement.depth}px) rotateX(${placement.rotateX * restTilt}deg) rotateY(${placement.rotateY * restTilt}deg) rotateZ(${placement.rotateZ}deg)`;
}

/** True on a phone-width stage, where cards take their compact seats. */
function useCompact() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const sync = () => setCompact(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return compact;
}

function FloatCard({
  project,
  placement,
  index,
  active,
  reduceMotion,
  compact,
  onOpen,
  register,
  onFocusChange,
}: {
  project: HomeProject;
  placement: Placement;
  index: number;
  active: boolean;
  reduceMotion: boolean;
  compact: boolean;
  onOpen: (index: number) => void;
  register: (index: number, patch: Partial<CardHandle>) => void;
  onFocusChange: (index: number, focused: boolean) => void;
}) {
  const spot = compact ? placement.compact : placement;

  return (
    <div
      className="plastic-float-slot"
      style={{
        left: `${spot.x}%`,
        top: `${spot.y}%`,
        opacity: active ? 1 : 0,
        transition: reduceMotion ? "none" : `opacity 0.6s ease ${index * 0.06}s`,
      }}
    >
      <div
        ref={(el) => register(index, { drift: el })}
        className="plastic-float-drift"
      >
        <button
          ref={(el) => register(index, { button: el })}
          type="button"
          className="plastic-float-card"
          onClick={() => onOpen(index)}
          onFocus={() => onFocusChange(index, true)}
          onBlur={() => onFocusChange(index, false)}
          style={{
            transform: restingTransform(placement, compact),
          }}
        >
          <span
            ref={(el) => register(index, { glow: el })}
            className="plastic-float-glow"
            style={{ opacity: 0 }}
            aria-hidden
          />
          <span className="plastic-float-no" aria-hidden>
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="plastic-float-name">{project.name}</span>
          <span className="plastic-float-meta">
            <span>{project.category}</span>
            <span>{project.status}</span>
          </span>
          <span
            ref={(el) => register(index, { open: el })}
            className="plastic-float-open"
            style={{ opacity: 0 }}
            aria-hidden
          >
            Open <span aria-hidden>→</span>
          </span>
        </button>
      </div>
    </div>
  );
}

export function FloatingProjectCards({
  projects,
  isActive,
  onOpen,
}: {
  projects: HomeProject[];
  isActive: boolean;
  /** Called with the project's place in the list; the home walks the tour to it. */
  onOpen: (index: number) => void;
}) {
  const reduceMotion = useStableReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const pointerRef = useRef({ x: NO_POINTER, y: NO_POINTER });
  const highlightRef = useRef(-1);
  const cardsRef = useRef<CardHandle[]>(
    PLACEMENTS.map(() => emptyCardHandle()),
  );
  const compact = useCompact();
  const [wantsHelp, setWantsHelp] = useState(true);

  const still = reduceMotion || !isActive;

  const register = useCallback((index: number, patch: Partial<CardHandle>) => {
    const current = cardsRef.current[index];
    if (!current) return;
    Object.assign(current, patch);
  }, []);

  const onFocusChange = useCallback((index: number, focused: boolean) => {
    const current = cardsRef.current[index];
    if (!current) return;
    current.focused = focused;
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      setSize({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Before the reader has moved a pointer — a touch screen, or simply a visitor
  // who has not moved yet — one window at a time is offered, then another.
  useEffect(() => {
    if (!wantsHelp || still) {
      highlightRef.current = -1;
      return;
    }
    let step = 0;
    highlightRef.current = 0;
    const id = window.setInterval(() => {
      step = (step + 1) % PLACEMENTS.length;
      highlightRef.current = step;
    }, 3600);
    return () => window.clearInterval(id);
  }, [wantsHelp, still]);

  useEffect(() => {
    if (still) {
      pointerRef.current.x = NO_POINTER;
      pointerRef.current.y = NO_POINTER;
      return;
    }
    const onMove = (event: PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      // Any real pointer takes over from the carousel of offers.
      setWantsHelp((help) => (help ? false : help));
      const rect = stage.getBoundingClientRect();
      pointerRef.current.x = event.clientX - rect.left;
      pointerRef.current.y = event.clientY - rect.top;
    };
    const onLeave = () => {
      pointerRef.current.x = NO_POINTER;
      pointerRef.current.y = NO_POINTER;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [still]);

  useEffect(() => {
    const count = Math.min(projects.length, PLACEMENTS.length);

    if (still) {
      for (let index = 0; index < count; index += 1) {
        const handle = cardsRef.current[index];
        const placement = PLACEMENTS[index];
        if (!handle || !placement) continue;
        handle.nx = { value: 0, velocity: 0 };
        handle.ny = { value: 0, velocity: 0 };
        handle.near = { value: 0, velocity: 0 };
        if (handle.drift) handle.drift.style.transform = "";
        if (handle.button) handle.button.style.transform = restingTransform(placement, compact);
        if (handle.glow) handle.glow.style.opacity = "0";
        if (handle.open) handle.open.style.opacity = "0";
      }
      return;
    }

    let rafId = 0;
    const restTilt = compact ? 0 : 1;
    const startTime = performance.now();
    let lastTime = startTime;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      const elapsed = (now - startTime) / 1000;
      lastTime = now;
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;
      const activeHighlight = highlightRef.current;

      for (let index = 0; index < count; index += 1) {
        const handle = cardsRef.current[index];
        const placement = PLACEMENTS[index];
        if (!handle || !placement) continue;

        const spot = compact ? placement.compact : placement;
        // Every card smooths the pointer with its own spring, so a quick sweep leaves
        // them strung out behind one another instead of arriving together. The
        // springs run on unit-space values (−1…1 across the card's reach, 0…1 near),
        // never on raw pointer pixels: a spring over a coordinate that starts
        // offscreen would spend a second travelling in from 10,000px.
        const stiffness = 34 + index * 9;
        const damping = 13 + index * 2.5;
        const settle = { stiffness, damping, mass: 0.6 } as const;

        const centreX = (size.width * spot.x) / 100;
        const centreY = (size.height * spot.y) / 100;
        const reach = placement.reach;
        // The title owns the middle. A card whose home is close to it answers less,
        // so a lift never grows into the word.
        const fromTitle = Math.hypot(
          centreX - size.width / 2,
          centreY - size.height / 2,
        );
        const clearance = clamp((fromTitle - 180) / 260, 0.45, 1);
        const answer = placement.answer * clearance;

        const rawX = clamp((px - centreX) / reach, -1, 1);
        const rawY = clamp((py - centreY) / reach, -1, 1);
        const distance = Math.hypot(px - centreX, py - centreY);
        const falloff = clamp(1 - distance / reach, 0, 1);
        // Cubed, not squared: the nearest card wins clearly and the others trail
        // well behind it, so the field never has two of them shouting at once.
        const rawNear = falloff * falloff * falloff;

        const nextNx = stepSpring(handle.nx, rawX, settle, dt).state;
        const nextNy = stepSpring(handle.ny, rawY, settle, dt).state;
        const nextNear = stepSpring(handle.near, rawNear, settle, dt).state;
        handle.nx = nextNx;
        handle.ny = nextNy;
        handle.near = nextNear;

        // With no pointer (a touch screen, or a reader who has not moved yet) the
        // field offers one window at a time, so the interaction is discoverable.
        const offered = activeHighlight === index ? 0.72 : 0;
        // A focused window comes forward exactly as a hovered one does, so the
        // keyboard gets the same cue as the pointer.
        const pull = Math.max(nextNear.value, offered, handle.focused ? 0.8 : 0);

        const rotateY = placement.rotateY * restTilt + nextNx.value * TILT * answer * nextNear.value;
        const rotateX = placement.rotateX * restTilt - nextNy.value * TILT * answer * nextNear.value;
        const z = placement.depth + LIFT * answer * pull;
        const nudgeX = nextNx.value * MAGNET * answer * nextNear.value;
        const nudgeY = nextNy.value * MAGNET * answer * nextNear.value;
        // The edge lights before the card moves: the approach is legible even when
        // the pointer is only passing by.
        const glow = clamp(pull * 1.6, 0, 1);
        // The invitation belongs to the card that has actually come forward: a card
        // merely within reach keeps the lit edge and nothing else.
        const invitation = clamp((glow - 0.62) / (0.92 - 0.62), 0, 1);

        if (handle.drift) {
          const cycle = elapsed - placement.delay;
          const phase = cycle > 0 ? (cycle % placement.breath) / placement.breath : 0;
          const driftY = -placement.lift * (0.5 - 0.5 * Math.cos(phase * Math.PI * 2));
          handle.drift.style.transform = `translate3d(0, ${driftY}px, 0)`;
        }
        if (handle.button) {
          handle.button.style.transform = `perspective(1000px) translate3d(${nudgeX}px, ${nudgeY}px, ${z}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${placement.rotateZ}deg)`;
        }
        if (handle.glow) handle.glow.style.opacity = String(glow);
        if (handle.open) handle.open.style.opacity = String(invitation);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [still, compact, projects.length, size.width, size.height]);

  return (
    <div ref={stageRef} className="plastic-float-stage">
      <div className="plastic-float-field">
        {projects.slice(0, PLACEMENTS.length).map((project, index) => (
          <FloatCard
            key={project.id}
            project={project}
            placement={PLACEMENTS[index]}
            index={index}
            active={isActive}
            reduceMotion={reduceMotion}
            compact={compact}
            onOpen={onOpen}
            register={register}
            onFocusChange={onFocusChange}
          />
        ))}
      </div>
    </div>
  );
}
