export type ObservationSource = "available" | "missing" | "unhealthy";

export type ArrivalKind = "on-time" | "early" | "late" | "unknown";

export interface ArrivalEvaluation {
  readonly kind: ArrivalKind;
  readonly delayMinutes: number | null;
  readonly scheduledMinutes: number | null;
  readonly observedMinutes: number | null;
  readonly statement: string;
  readonly reason: string | null;
}

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY_MINUTES = 1440;

function clockMinutes(value: string): number | null {
  if (typeof value !== "string") return null;
  const match = CLOCK.exec(value);
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  return hours * 60 + minutes;
}

function unknown(reason: string): ArrivalEvaluation {
  return {
    kind: "unknown",
    delayMinutes: null,
    scheduledMinutes: null,
    observedMinutes: null,
    statement: reason,
    reason,
  };
}

export function evaluateArrival(
  scheduledTime: string,
  observedTime: string,
  nextDay: boolean,
  source: ObservationSource,
): ArrivalEvaluation {
  if (source === "missing") {
    return unknown(
      "The observation is missing — the delay is unknown because no arrival was recorded.",
    );
  }
  if (source === "unhealthy") {
    return unknown(
      "The feed is unhealthy — the delay is unknown because the observation cannot be trusted.",
    );
  }
  const scheduled = clockMinutes(scheduledTime);
  const observed = clockMinutes(observedTime);
  if (scheduled === null || observed === null) {
    return unknown(
      "The delay is unknown because both local times must be valid HH:MM entries.",
    );
  }
  const observedTotal = observed + (nextDay ? DAY_MINUTES : 0);
  const delta = observedTotal - scheduled;
  const kind: ArrivalKind =
    delta === 0 ? "on-time" : delta < 0 ? "early" : "late";
  const result =
    kind === "on-time"
      ? "arrived on time"
      : kind === "early"
        ? `arrived ${Math.abs(delta)} minutes early`
        : `arrived ${delta} minutes late`;
  const day = nextDay ? " (next day)" : "";
  return {
    kind,
    delayMinutes: delta,
    scheduledMinutes: scheduled,
    observedMinutes: observed,
    statement: `Scheduled ${scheduledTime}, observed ${observedTime}${day} — ${result}.`,
    reason: null,
  };
}

export function dayAssumption(nextDay: boolean): string {
  return nextDay
    ? "Next-day arrival: 24 hours added to the observed clock"
    : "Same-day arrival: no rollover applied";
}

export interface RouteStopInput {
  readonly stopId: string;
  readonly name: string;
  readonly scheduledTime: string;
  readonly observedTime: string | null;
  readonly nextDay: boolean;
  readonly source: ObservationSource;
}

export interface RouteStopEvaluation {
  readonly stopId: string;
  readonly name: string;
  readonly arrival: ArrivalEvaluation;
  readonly basis: "observed" | "carried" | "unknown";
  readonly propagatedDelayMinutes: number | null;
  readonly statement: string;
}

function delayText(delay: number): string {
  if (delay === 0) return "a 0-minute delay";
  if (delay < 0) return `${Math.abs(delay)} minutes early`;
  return `${delay} minutes late`;
}

export function selectRouteStops<T extends { readonly stopId: string }>(
  stops: readonly T[],
  fromId: string,
  toId: string,
): readonly T[] | null {
  if (fromId === toId) return null;
  const fromIndex = stops.findIndex((stop) => stop.stopId === fromId);
  if (fromIndex === -1) return null;
  const toIndex = stops.findIndex(
    (stop, index) => index > fromIndex && stop.stopId === toId,
  );
  if (toIndex === -1) return null;
  return stops.slice(fromIndex, toIndex + 1);
}

export function evaluateRoute(
  stops: readonly RouteStopInput[],
): readonly RouteStopEvaluation[] {
  const results: RouteStopEvaluation[] = [];
  for (const stop of stops) {
    const arrival = evaluateArrival(
      stop.scheduledTime,
      stop.observedTime ?? "",
      stop.nextDay,
      stop.source,
    );
    const previous = results.length > 0 ? results[results.length - 1] : null;
    if (
      stop.source === "available" &&
      stop.observedTime !== null &&
      arrival.kind !== "unknown" &&
      arrival.delayMinutes !== null
    ) {
      results.push({
        stopId: stop.stopId,
        name: stop.name,
        arrival,
        basis: "observed",
        propagatedDelayMinutes: arrival.delayMinutes,
        statement: arrival.statement,
      });
      continue;
    }
    if (
      previous !== null &&
      previous.basis === "observed" &&
      previous.propagatedDelayMinutes !== null
    ) {
      const delay = previous.propagatedDelayMinutes;
      results.push({
        stopId: stop.stopId,
        name: stop.name,
        arrival,
        basis: "carried",
        propagatedDelayMinutes: delay,
        statement: `Expected ${delayText(delay)} from the previous stop — carried, not observed.`,
      });
      continue;
    }
    results.push({
      stopId: stop.stopId,
      name: stop.name,
      arrival,
      basis: "unknown",
      propagatedDelayMinutes: null,
      statement:
        previous === null
          ? "The delay is unknown — no usable observation at this stop and no previous stop to carry from."
          : "The delay is unknown — no usable observation at this stop and the previous stop was not observed.",
    });
  }
  return results;
}
