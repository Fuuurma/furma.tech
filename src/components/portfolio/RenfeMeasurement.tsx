"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  dayAssumption,
  evaluateArrival,
  evaluateRoute,
  type ObservationSource,
  type RouteStopInput,
} from "@/lib/renfe-measurement";

export interface RenfeStopState {
  readonly observed: string;
  readonly source: ObservationSource;
}

export interface RenfeMeasurementState {
  readonly scheduled: string;
  readonly observed: string;
  readonly nextDay: boolean;
  readonly source: ObservationSource;
  readonly stops?: readonly RenfeStopState[];
}

interface RenfeMeasurementViewProps {
  state: RenfeMeasurementState;
  hydrated: boolean;
  onScheduled: (value: string) => void;
  onObserved: (value: string) => void;
  onNextDay: (checked: boolean) => void;
  onSource: (source: ObservationSource) => void;
  onReset: () => void;
  onStopObserved?: (index: number, value: string) => void;
  onStopSource?: (index: number, source: ObservationSource) => void;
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

const ROUTE_TAIL = [
  { stopId: "stop-2", name: "Second stop", scheduledTime: "08:20" },
  { stopId: "stop-3", name: "Third stop", scheduledTime: "08:40" },
] as const;

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function initialState(): RenfeMeasurementState {
  return {
    scheduled: "",
    observed: "",
    nextDay: false,
    source: "available",
    stops: [
      { observed: "", source: "available" },
      { observed: "", source: "available" },
    ],
  };
}

export function RenfeMeasurementView({
  state,
  hydrated,
  onScheduled,
  onObserved,
  onNextDay,
  onSource,
  onReset,
  onStopObserved,
  onStopSource,
  scheduledRef,
}: RenfeMeasurementViewProps) {
  const evaluation = evaluateArrival(
    state.scheduled,
    state.observed,
    state.nextDay,
    state.source,
  );
  const observationOff = state.source !== "available";
  const routeStops = state.stops ?? [];
  const hasRoute = state.stops !== undefined;
  const routeInputs: readonly RouteStopInput[] = hasRoute
    ? [
        {
          stopId: "stop-1",
          name: "First stop",
          scheduledTime: state.scheduled,
          observedTime: state.observed === "" ? null : state.observed,
          nextDay: state.nextDay,
          source: state.source,
        },
        ...ROUTE_TAIL.map((tail, index) => {
          const stop = routeStops[index] ?? {
            observed: "",
            source: "missing" as ObservationSource,
          };
          return {
            stopId: tail.stopId,
            name: tail.name,
            scheduledTime: tail.scheduledTime,
            observedTime:
              stop.source === "available" && stop.observed !== ""
                ? stop.observed
                : null,
            nextDay: false,
            source: stop.source,
          };
        }),
      ]
    : [];
  const route = hasRoute ? evaluateRoute(routeInputs) : [];
  const stopsChanged = routeStops.some(
    (stop) => stop.observed !== "" || stop.source !== "available",
  );
  const changed =
    state.scheduled !== "" ||
    state.observed !== "" ||
    state.nextDay ||
    state.source !== "available" ||
    stopsChanged;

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

      {hydrated && hasRoute ? (
        <section
          aria-labelledby="renfe-route-stops-heading"
          className="border-t border-foreground/10 p-5 md:p-6"
        >
          <h3
            id="renfe-route-stops-heading"
            className="font-sans text-body font-semibold tracking-tight"
          >
            Stops 2 and 3
          </h3>
          <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
            Fixed illustrative scheduled times, each with its own observation.
          </p>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            {ROUTE_TAIL.map((tail, index) => {
              const stop = routeStops[index] ?? {
                observed: "",
                source: "missing" as ObservationSource,
              };
              const stopObservationOff = stop.source !== "available";
              const inputId = `renfe-${tail.stopId}-observed`;
              return (
                <div key={tail.stopId} className="min-w-0">
                  <p className="plastic-label m-0 text-foreground/55">
                    {tail.name} · scheduled {tail.scheduledTime}
                  </p>
                  <label htmlFor={inputId} className="plastic-label mt-4 block">
                    Observed local time for {tail.name}
                  </label>
                  <input
                    id={inputId}
                    type="time"
                    step={60}
                    value={stop.observed}
                    disabled={stopObservationOff}
                    onChange={(event) =>
                      onStopObserved?.(index, event.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    aria-pressed={stopObservationOff}
                    onClick={() =>
                      onStopSource?.(
                        index,
                        stopObservationOff ? "available" : "missing",
                      )
                    }
                    className={`${BUTTON_CLASS} mt-4`}
                  >
                    {stopObservationOff
                      ? "Restore observation"
                      : "Withdraw observation"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {hasRoute ? (
        <section
          aria-labelledby="renfe-route-evaluation-heading"
          className="border-t border-foreground/10 p-5 md:p-6"
        >
          <h3
            id="renfe-route-evaluation-heading"
            className="font-sans text-body font-semibold tracking-tight"
          >
            Three-stop route
          </h3>
          <ul className="mt-5 grid gap-4" aria-label="Route stop evaluation">
            {route.map((stop, index) => (
              <li
                key={`${stop.stopId}-${index}`}
                className="border-l border-foreground/25 pl-4"
              >
                <p className="plastic-label m-0 text-foreground/55">
                  {stop.name}
                </p>
                <p className="plastic-label m-0 mt-2 text-foreground/65">
                  Basis:{" "}
                  {stop.basis === "observed"
                    ? "Observed"
                    : stop.basis === "carried"
                      ? "Carried expectation"
                      : "Unknown"}
                </p>
                <p className="plastic-label m-0 mt-2 text-foreground/65">
                  {stop.propagatedDelayMinutes === null
                    ? "Delay unknown"
                    : `${
                        stop.basis === "carried"
                          ? "Expected delay"
                          : "Observed delay"
                      }: ${stop.propagatedDelayMinutes} min`}
                </p>
                <p className="font-sans text-body leading-relaxed m-0 mt-1 max-w-[62ch] text-foreground/80">
                  {stop.statement}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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

  const updateStop = (index: number, patch: Partial<RenfeStopState>) => {
    setState((current) => ({
      ...current,
      stops: (current.stops ?? []).map((stop, stopIndex) =>
        stopIndex === index ? { ...stop, ...patch } : stop,
      ),
    }));
  };

  return (
    <RenfeMeasurementView
      state={state}
      hydrated={hydrated}
      onScheduled={(scheduled) => setState((current) => ({ ...current, scheduled }))}
      onObserved={(observed) => setState((current) => ({ ...current, observed }))}
      onNextDay={(nextDay) => setState((current) => ({ ...current, nextDay }))}
      onSource={(source) => setState((current) => ({ ...current, source }))}
      onStopObserved={(index, observed) => updateStop(index, { observed })}
      onStopSource={(index, source) => updateStop(index, { source })}
      onReset={reset}
      scheduledRef={scheduledRef}
    />
  );
}
