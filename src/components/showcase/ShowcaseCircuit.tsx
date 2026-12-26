"use client";

import { useSyncExternalStore } from "react";
import {
  SHOWCASE_CIRCUIT_STEPS,
  SHOWCASE_CIRCUIT_STORAGE_KEY,
  isCircuitComplete,
  nextCircuitStepId,
  normalizeCircuitProgress,
  parseCircuitProgress,
  serializeCircuitProgress,
  type ShowcaseCircuitStepState,
} from "@/lib/showcase-circuit";
import { trackEvent } from "@/lib/track-event";
import { ShowcaseRoomDoor } from "@/components/showcase/ShowcaseRoomDoor";

const CIRCUIT_CHANGE_EVENT = "furma:showcase-circuit-change";
const NO_PROGRESS: readonly string[] = [];

const STEP_LINK_CLASS = [
  "flex min-h-[44px] items-baseline gap-3 py-3",
  "text-foreground transition-colors hover:text-foreground/70",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

let progress: readonly string[] | null = null;

function readStoredProgress(): readonly string[] {
  try {
    return parseCircuitProgress(
      window.localStorage.getItem(SHOWCASE_CIRCUIT_STORAGE_KEY),
    );
  } catch {
    return NO_PROGRESS;
  }
}

function getProgress(): readonly string[] {
  progress ??=
    typeof window === "undefined" ? NO_PROGRESS : readStoredProgress();
  return progress;
}

function subscribeProgress(onChange: () => void): () => void {
  const sync = () => {
    progress = readStoredProgress();
    onChange();
  };
  window.addEventListener("storage", sync);
  window.addEventListener(CIRCUIT_CHANGE_EVENT, sync);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(CIRCUIT_CHANGE_EVENT, sync);
  };
}

function getServerProgress(): readonly string[] {
  return NO_PROGRESS;
}

function recordStep(next: readonly string[]): void {
  progress = normalizeCircuitProgress(next);
  try {
    window.localStorage.setItem(
      SHOWCASE_CIRCUIT_STORAGE_KEY,
      serializeCircuitProgress(progress),
    );
  } catch {
  }
  window.dispatchEvent(new Event(CIRCUIT_CHANGE_EVENT));
}

function stateFor(
  id: string,
  opened: readonly string[],
  nextId: string | null,
): ShowcaseCircuitStepState {
  if (opened.includes(id)) return "done";
  return id === nextId ? "current" : "unvisited";
}

function markerFor(state: ShowcaseCircuitStepState): string {
  if (state === "done") return "Opened";
  if (state === "current") return "Open next";
  return "Not opened";
}

export function ShowcaseCircuit() {
  const opened = useSyncExternalStore(
    subscribeProgress,
    getProgress,
    getServerProgress,
  );
  const complete = isCircuitComplete(opened);
  const nextId = nextCircuitStepId(opened);

  function openStep(id: string) {
    const current = getProgress();
    if (current.includes(id)) return;
    const next = normalizeCircuitProgress([...current, id]);
    recordStep(next);
    trackEvent("showcase_circuit_step_open", { product: id });
    if (isCircuitComplete(next)) {
      trackEvent("showcase_circuit_complete", { product: id });
    }
  }

  return (
    <section
      aria-labelledby="showcase-circuit-title"
      className="border-b border-foreground/10 bg-background text-foreground"
    >
      <div className="max-w-[1280px] mx-auto px-6 md:px-12 py-10 md:py-14">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="showcase-circuit-title" className="plastic-label m-0">
            The circuit
          </h2>
          <p className="m-0 font-mono text-label text-foreground/70">
            Open the {SHOWCASE_CIRCUIT_STEPS.length} example doors in order.
            Progress stays in this browser.
          </p>
        </div>
        <ol className="m-0 mt-5 grid list-none grid-cols-1 gap-x-8 p-0 md:grid-cols-2">
          {SHOWCASE_CIRCUIT_STEPS.map((step, index) => {
            const state = stateFor(step.id, opened, nextId);
            return (
              <li
                key={step.id}
                data-state={state}
                className="border-t border-foreground/10"
              >
                <a
                  href={step.href}
                  onClick={() => openStep(step.id)}
                  aria-current={state === "current" ? "step" : undefined}
                  className={STEP_LINK_CLASS}
                >
                  <span className="plastic-label tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-sans text-small font-medium leading-snug">
                      {step.name}
                    </span>
                    <span className="block font-mono text-meta leading-relaxed text-foreground/60">
                      {step.action}
                    </span>
                  </span>
                  <span
                    className={
                      state === "current"
                        ? "plastic-label shrink-0 text-foreground"
                        : "plastic-label shrink-0 text-foreground/50"
                    }
                  >
                    {markerFor(state)}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
        <div
          aria-live="polite"
          className="mt-4 border-t border-foreground/10 pt-4"
        >
          {complete ? (
            <>
              <p className="m-0 font-mono text-small leading-relaxed text-foreground/75">
                All {SHOWCASE_CIRCUIT_STEPS.length} proofs opened.{" "}
                <a
                  href="/portfolio"
                  className="text-foreground underline underline-offset-4 hover:text-foreground/70"
                >
                  See the shortlist <span aria-hidden>→</span>
                </a>
              </p>
              <ShowcaseRoomDoor openedIds={opened} />
            </>
          ) : (
            <p className="m-0 font-mono text-meta leading-relaxed text-foreground/60">
              {opened.length === 0
                ? "No doors opened yet."
                : `${opened.length} of ${SHOWCASE_CIRCUIT_STEPS.length} opened.`}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
