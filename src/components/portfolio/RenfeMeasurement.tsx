"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  dayAssumption,
  evaluateArrival,
  evaluateRoute,
  selectRouteStops,
  type ObservationSource,
  type RouteStopEvaluation,
  type RouteStopInput,
} from "@/lib/renfe-measurement";
import { buildRenfeRouteBrief } from "@/lib/renfe-route-brief";
import { trackEvent } from "@/lib/track-event";
import type { DelayBudgetVerdict } from "#renfe-delay-budget";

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
  readonly routeFromId?: string;
  readonly routeToId?: string;
  readonly budgetMinutes?: number;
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
  onRouteFrom?: (stopId: string) => void;
  onRouteTo?: (stopId: string) => void;
  onBudget?: (minutes: number) => void;
  scheduledRef?: { current: HTMLInputElement | null };
}

type BriefCopyStatus = "idle" | "copied" | "failed";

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

const MODELLED_STOPS = [
  { stopId: "stop-1" },
  ...ROUTE_TAIL.map((tail) => ({ stopId: tail.stopId })),
];

const ROUTE_WORDS: Readonly<Record<number, string>> = { 2: "Two", 3: "Three" };

const DELAY_BUDGET_MIN = 0;
const DELAY_BUDGET_MAX = 60;
const DELAY_BUDGET_DEFAULT = 15;

function clampBudgetMinutes(value: number): number {
  if (!Number.isFinite(value)) return DELAY_BUDGET_DEFAULT;
  return Math.min(
    DELAY_BUDGET_MAX,
    Math.max(DELAY_BUDGET_MIN, Math.round(value)),
  );
}

function budgetVerdictFor(
  evaluations: readonly RouteStopEvaluation[],
  budgetMinutes: number,
): DelayBudgetVerdict {
  const budget = clampBudgetMinutes(budgetMinutes);
  let firstUnknown: RouteStopEvaluation | null = null;
  for (const stop of evaluations) {
    const delay = stop.propagatedDelayMinutes;
    if (stop.basis === "observed" && delay !== null) {
      if (delay > budget) {
        const overage = delay - budget;
        return {
          kind: "breaks",
          budgetMinutes: budget,
          stopId: stop.stopId,
          stopName: stop.name,
          delayMinutes: delay,
          overageMinutes: overage,
          statement: `First over budget at ${stop.name}: observed delay ${delay} minutes against a ${budget}-minute budget (${overage} minutes over).`,
        };
      }
      continue;
    }
    if (firstUnknown === null) firstUnknown = stop;
  }
  if (firstUnknown !== null) {
    const reason = firstUnknown.arrival.reason ?? firstUnknown.statement;
    return {
      kind: "unknown",
      budgetMinutes: budget,
      stopId: firstUnknown.stopId,
      stopName: firstUnknown.name,
      reason,
      statement: `A ${budget}-minute budget cannot be judged at ${firstUnknown.name}. ${reason}`,
    };
  }
  return {
    kind: "holds",
    budgetMinutes: budget,
    statement:
      evaluations.length === 0
        ? `No stops to check — the ${budget}-minute budget is never tested.`
        : `All ${evaluations.length} stops stay within the ${budget}-minute budget — the route holds.`,
  };
}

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
    routeFromId: "stop-1",
    routeToId: "stop-3",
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
  onRouteFrom,
  onRouteTo,
  onBudget,
  scheduledRef,
}: RenfeMeasurementViewProps) {
  const [briefCopyStatus, setBriefCopyStatus] =
    useState<BriefCopyStatus>("idle");
  const [copiedBrief, setCopiedBrief] = useState<string | null>(null);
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
  const firstStopId = routeInputs[0]?.stopId ?? "";
  const lastStopId = routeInputs[routeInputs.length - 1]?.stopId ?? "";
  const requestedFromId = state.routeFromId ?? firstStopId;
  const requestedToId = state.routeToId ?? lastStopId;
  const selectedStops = selectRouteStops(
    routeInputs,
    requestedFromId,
    requestedToId,
  );
  const displayedStops = selectedStops ?? routeInputs;
  const effectiveFromId = displayedStops[0]?.stopId ?? firstStopId;
  const effectiveToId =
    displayedStops[displayedStops.length - 1]?.stopId ?? lastStopId;
  const route = hasRoute ? evaluateRoute(displayedStops) : [];
  const routeChanged =
    effectiveFromId !== firstStopId || effectiveToId !== lastStopId;
  const stopsChanged = routeStops.some(
    (stop) => stop.observed !== "" || stop.source !== "available",
  );
  const budgetChanged =
    (state.budgetMinutes ?? DELAY_BUDGET_DEFAULT) !== DELAY_BUDGET_DEFAULT;
  const changed =
    state.scheduled !== "" ||
    state.observed !== "" ||
    state.nextDay ||
    state.source !== "available" ||
    stopsChanged ||
    routeChanged ||
    budgetChanged;
  const brief = buildRenfeRouteBrief(displayedStops, route);
  const budgetVerdict = hasRoute
    ? budgetVerdictFor(route, state.budgetMinutes ?? DELAY_BUDGET_DEFAULT)
    : null;
  const shownBriefCopyStatus: BriefCopyStatus =
    copiedBrief === brief ? briefCopyStatus : "idle";

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
    } catch {
      setBriefCopyStatus("failed");
      setCopiedBrief(brief);
      return;
    }
    setBriefCopyStatus("copied");
    setCopiedBrief(brief);
    trackEvent("renfe_route_brief_copy", { product: "putarenfe" });
  }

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
            {`${ROUTE_WORDS[route.length] ?? route.length}-stop route`}
          </h3>
          {hydrated ? (
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="renfe-route-from" className="plastic-label block">
                  From
                </label>
                <select
                  id="renfe-route-from"
                  value={effectiveFromId}
                  onChange={(event) => {
                    const stopId = event.target.value;
                    if (
                      selectRouteStops(routeInputs, stopId, effectiveToId) !==
                      null
                    ) {
                      onRouteFrom?.(stopId);
                    }
                  }}
                  className={INPUT_CLASS}
                >
                  {routeInputs.map((stop) => (
                    <option key={stop.stopId} value={stop.stopId}>
                      {stop.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="renfe-route-to" className="plastic-label block">
                  To
                </label>
                <select
                  id="renfe-route-to"
                  value={effectiveToId}
                  onChange={(event) => {
                    const stopId = event.target.value;
                    if (
                      selectRouteStops(routeInputs, effectiveFromId, stopId) !==
                      null
                    ) {
                      onRouteTo?.(stopId);
                    }
                  }}
                  className={INPUT_CLASS}
                >
                  {routeInputs.map((stop) => (
                    <option key={stop.stopId} value={stop.stopId}>
                      {stop.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}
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
          {hydrated && budgetVerdict !== null ? (
            <div className="mt-6 border-t border-foreground/10 pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <label htmlFor="renfe-delay-budget" className="plastic-label">
                  Delay budget
                </label>
                <p className="plastic-label m-0 text-foreground/65">
                  {`${budgetVerdict.budgetMinutes} min`}
                </p>
              </div>
              <input
                id="renfe-delay-budget"
                type="range"
                min={DELAY_BUDGET_MIN}
                max={DELAY_BUDGET_MAX}
                step={1}
                value={budgetVerdict.budgetMinutes}
                onChange={(event) => onBudget?.(Number(event.target.value))}
                className="mt-3 block h-11 w-full max-w-[26rem] cursor-pointer accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              />
              <p
                aria-live="polite"
                className="font-sans text-body leading-relaxed m-0 mt-3 max-w-[62ch] text-foreground/80"
              >
                {budgetVerdict.statement}
              </p>
            </div>
          ) : null}
          {hydrated ? (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => void copyBrief()}
                className={BUTTON_CLASS}
              >
                Copy route brief
              </button>
              <p
                role="status"
                aria-live="polite"
                className="plastic-label m-0 text-foreground/75"
              >
                {shownBriefCopyStatus === "copied"
                  ? "Copied — paste the route brief where you need it."
                  : shownBriefCopyStatus === "failed"
                    ? "Copy failed — try copying the route brief again."
                    : ""}
              </p>
            </div>
          ) : null}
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

  const changeRouteFrom = (fromId: string) => {
    setState((current) => {
      const toId = current.routeToId ?? "stop-3";
      return selectRouteStops(MODELLED_STOPS, fromId, toId) === null
        ? current
        : { ...current, routeFromId: fromId };
    });
  };

  const changeRouteTo = (toId: string) => {
    setState((current) => {
      const fromId = current.routeFromId ?? "stop-1";
      return selectRouteStops(MODELLED_STOPS, fromId, toId) === null
        ? current
        : { ...current, routeToId: toId };
    });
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
      onRouteFrom={changeRouteFrom}
      onRouteTo={changeRouteTo}
      onBudget={(budgetMinutes) =>
        setState((current) => ({ ...current, budgetMinutes }))
      }
      onReset={reset}
      scheduledRef={scheduledRef}
    />
  );
}
