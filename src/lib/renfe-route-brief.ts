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

const EVALUATION_ROOM_HASH_PREFIX = "#evaluation-room=";
const EVALUATION_ROOM_VERSION = 1;
const ROOM_BUDGET_MIN_MINUTES = 0;
const ROOM_BUDGET_MAX_MINUTES = 60;
const ROOM_BUDGET_DEFAULT_MINUTES = 15;
const EVALUATION_ROOM_QART_VERSION = 1;
const roomTextEncoder = new TextEncoder();

function roomBudgetMinutes(value: number): number {
  if (!Number.isFinite(value)) return ROOM_BUDGET_DEFAULT_MINUTES;
  return Math.min(
    ROOM_BUDGET_MAX_MINUTES,
    Math.max(ROOM_BUDGET_MIN_MINUTES, Math.round(value)),
  );
}

function roomBytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function buildRenfeEvaluationRoomHref(
  fromId: string,
  toId: string,
  budgetMinutes: number,
): string | null {
  if (fromId.trim() === "" || toId.trim() === "" || fromId === toId) {
    return null;
  }
  const payload = JSON.stringify({
    version: EVALUATION_ROOM_VERSION,
    need: "",
    productIds: ["putarenfe"],
    renfe: {
      from: fromId,
      to: toId,
      budgetMinutes: roomBudgetMinutes(budgetMinutes),
    },
    pond: { title: "", day: "today" },
    qart: { label: "", version: EVALUATION_ROOM_QART_VERSION },
    gambitNote: "",
  });
  const token = roomBytesToBase64Url(roomTextEncoder.encode(payload));
  return `/portfolio${EVALUATION_ROOM_HASH_PREFIX}${token}`;
}
