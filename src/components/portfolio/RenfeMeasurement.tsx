"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  dayAssumption,
  evaluateArrival,
  type ObservationSource,
} from "@/lib/renfe-measurement";

export interface RenfeMeasurementState {
  readonly scheduled: string;
  readonly observed: string;
  readonly nextDay: boolean;
  readonly source: ObservationSource;
}

interface RenfeMeasurementViewProps {
  state: RenfeMeasurementState;
  hydrated: boolean;
  onScheduled: (value: string) => void;
  onObserved: (value: string) => void;
  onNextDay: (checked: boolean) => void;
  onSource: (source: ObservationSource) => void;
  onReset: () => void;
  scheduledRef?: { current: HTMLInputElement | null };
}

const SOURCES: readonly { id: ObservationSource; label: string }[] = [
  { id: "available", label: "Available" },
  { id: "missing", label: "Missing" },
  { id: "unhealthy", label: "Unhealthy" },
];

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const INPUT_CLASS = [
  "mt-3 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function initialState(): RenfeMeasurementState {
  return { scheduled: "", observed: "", nextDay: false, source: "available" };
}

export function RenfeMeasurementView({
  state,
  hydrated,
  onScheduled,
  onObserved,
  onNextDay,
  onSource,
  onReset,
  scheduledRef,
}: RenfeMeasurementViewProps) {
  const evaluation = evaluateArrival(
    state.scheduled,
    state.observed,
    state.nextDay,
    state.source,
  );
  const observationOff = state.source !== "available";
  const changed =
    state.scheduled !== "" ||
    state.observed !== "" ||
    state.nextDay ||
    state.source !== "available";

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Local, illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          This is a local, illustrative check: no live feed, no service claim,
          nothing stored or sent. Set a scheduled and an observed local time,
          then withdraw the observation to see why the delay becomes unknown.
        </p>
      </div>

      <div className="grid gap-6 p-5 md:p-6 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="plastic-label m-0 text-foreground/55">01</p>
          <h3 className="font-sans text-body font-semibold tracking-tight mt-2">
            Scheduled arrival
          </h3>
          {hydrated ? (
            <>
              <label htmlFor="renfe-scheduled" className="plastic-label mt-5 block">
                Scheduled local time
              </label>
              <input
                id="renfe-scheduled"
                ref={scheduledRef}
                type="time"
                step={60}
                value={state.scheduled}
                onChange={(event) => onScheduled(event.target.value)}
                className={INPUT_CLASS}
              />
            </>
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="plastic-label m-0 text-foreground/55">02</p>
          <h3 className="font-sans text-body font-semibold tracking-tight mt-2">
            Observed arrival
          </h3>
          {hydrated ? (
            <>
              <label htmlFor="renfe-observed" className="plastic-label mt-5 block">
                Observed local time
              </label>
              <input
                id="renfe-observed"
                type="time"
                step={60}
                value={state.observed}
                disabled={observationOff}
                onChange={(event) => onObserved(event.target.value)}
                className={INPUT_CLASS}
              />
              <label
                htmlFor="renfe-next-day"
                className="plastic-label mt-4 flex cursor-pointer items-start gap-3"
              >
                <input
                  id="renfe-next-day"
                  type="checkbox"
                  checked={state.nextDay}
                  disabled={observationOff}
                  onChange={(event) => onNextDay(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                />
                The observed arrival is on the next day
              </label>
            </>
          ) : null}
        </div>
      </div>

      {hydrated ? (
        <fieldset className="border-t border-foreground/10 p-5 md:p-6">
          <legend className="plastic-label text-foreground/65">
            Observation state
          </legend>
          <div className="mt-4 flex flex-wrap gap-2">
            {SOURCES.map((source) => (
              <button
                key={source.id}
                type="button"
                aria-pressed={state.source === source.id}
                onClick={() => onSource(source.id)}
                className={BUTTON_CLASS}
              >
                {source.label}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="border-t border-foreground/10 p-5 md:p-6">
        <p role="status" aria-live="polite" className="font-sans text-body leading-relaxed m-0 min-h-[1.6em] max-w-[62ch] text-foreground/80">
          {evaluation.statement}
        </p>
        <p className="plastic-label m-0 mt-3 text-foreground/60">
          {dayAssumption(state.nextDay)}
        </p>
      </div>

      {hydrated && changed ? (
        <div className="border-t border-foreground/10 p-5 md:p-6">
          <button type="button" onClick={onReset} className={BUTTON_CLASS}>
            Reset the example
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function RenfeMeasurement() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [state, setState] = useState<RenfeMeasurementState>(initialState);
  const scheduledRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setState(initialState());
    requestAnimationFrame(() => scheduledRef.current?.focus());
  };

  return (
    <RenfeMeasurementView
      state={state}
      hydrated={hydrated}
      onScheduled={(scheduled) => setState((current) => ({ ...current, scheduled }))}
      onObserved={(observed) => setState((current) => ({ ...current, observed }))}
      onNextDay={(nextDay) => setState((current) => ({ ...current, nextDay }))}
      onSource={(source) => setState((current) => ({ ...current, source }))}
      onReset={reset}
      scheduledRef={scheduledRef}
    />
  );
}
