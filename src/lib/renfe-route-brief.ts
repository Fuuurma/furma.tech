import type {
  RouteStopEvaluation,
  RouteStopInput,
} from "./renfe-measurement";

function delayText(delay: number): string {
  if (delay === 0) return "0 minutes (on time)";
  if (delay < 0) return `${Math.abs(delay)} minutes early`;
  return `${delay} minutes late`;
}

function basisText(basis: RouteStopEvaluation["basis"]): string {
  if (basis === "observed") return "observed";
  if (basis === "carried") return "carried expectation";
  return "unknown";
}

export function buildRenfeRouteBrief(
  stops: readonly RouteStopInput[],
  route: readonly RouteStopEvaluation[],
): string {
  const byId = new Map(stops.map((stop) => [stop.stopId, stop]));
  const first = route[0];
  const last = route[route.length - 1];
  const lines: string[] = [
    "# Renfe route brief",
    "",
    `From ${first?.name ?? "unknown"} to ${last?.name ?? "unknown"}.`,
    "",
    "This example uses no live feed, makes no service claim, and persists nothing.",
    "",
    "## Stops",
    "",
    "| Stop | Scheduled | Observed | Basis | Delay |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const stop of route) {
    const input = byId.get(stop.stopId);
    const scheduled = input?.scheduledTime ?? "unknown";
    const observed =
      input?.source === "available" && input.observedTime !== null
        ? input.observedTime
        : "not observed";
    const reason = stop.arrival.reason ?? stop.statement;
    const delay =
      stop.propagatedDelayMinutes === null
        ? `unknown — ${reason}`
        : stop.basis === "carried"
          ? `expected ${delayText(stop.propagatedDelayMinutes)} (carried, not observed)`
          : delayText(stop.propagatedDelayMinutes);
    lines.push(
      `| ${stop.name} | ${scheduled} | ${observed} | ${basisText(stop.basis)} | ${delay} |`,
    );
  }
  const breakStop = route.find((stop) => stop.basis === "unknown");
  lines.push("", "## Delay chain", "");
  if (route.length === 0) {
    lines.push(
      "The delay is unknown — no stops were chosen, so no delay can be stated.",
    );
  } else if (breakStop) {
    const reason = breakStop.arrival.reason ?? breakStop.statement;
    lines.push(
      `The delay chain breaks at ${breakStop.name}: the delay is unknown. ${reason}`,
    );
  } else {
    lines.push(
      "The delay chain holds across all chosen stops; no stop becomes unknown.",
    );
  }
  return `${lines.join("\n")}\n`;
}
