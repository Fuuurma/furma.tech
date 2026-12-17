export type ArrivalSource = "available" | "missing" | "unhealthy";

export type ArrivalUnknownReason =
  | "feed-missing"
  | "feed-unhealthy"
  | "times-incomplete"
  | "times-unreadable";

export type ArrivalDirection = "early" | "on-time" | "late";

export interface ArrivalInput {
  readonly scheduled: string;
  readonly observed: string;
  readonly nextDayArrival: boolean;
  readonly source: ArrivalSource;
}

interface ArrivalOperands {
  readonly scheduled: string;
  readonly observed: string;
  readonly nextDayArrival: boolean;
}

export interface ArrivalMeasurement extends ArrivalOperands {
  readonly kind: "measured";
  readonly minutes: number;
  readonly direction: ArrivalDirection;
  readonly delay: string;
  readonly sentence: string;
}

export interface ArrivalUnknown extends ArrivalOperands {
  readonly kind: "unknown";
  readonly reason: ArrivalUnknownReason;
  readonly sentence: string;
}

export type ArrivalEvaluation = ArrivalMeasurement | ArrivalUnknown;

const MINUTES_PER_DAY = 24 * 60;

const UNKNOWN_REASONS: Record<ArrivalUnknownReason, string> = {
  "feed-missing":
    "the observation feed is missing, so no arrival was collected",
  "feed-unhealthy":
    "the observation feed is unhealthy, so its reading cannot be trusted",
  "times-incomplete": "a scheduled and an observed time are both needed",
  "times-unreadable": "times must read HH:MM on a 24-hour clock",
};

function parseClockMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function operandLabel(value: string): string {
  return value === "" ? "(empty)" : value;
}

function operandsSentence(operands: ArrivalOperands): string {
  const nextDay = operands.nextDayArrival ? " (next day)" : "";
  return `Scheduled ${operandLabel(operands.scheduled)}, observed ${operandLabel(operands.observed)}${nextDay}`;
}

function delayWords(minutes: number): string {
  if (minutes === 0) return "on time";
  const magnitude = Math.abs(minutes);
  const direction = minutes > 0 ? "late" : "early";
  if (magnitude < 60) {
    return `${magnitude} minute${magnitude === 1 ? "" : "s"} ${direction}`;
  }
  const hours = Math.floor(magnitude / 60);
  const rest = magnitude % 60;
  const hourText = `${hours} hour${hours === 1 ? "" : "s"}`;
  if (rest === 0) return `${hourText} ${direction}`;
  return `${hourText} ${rest} minute${rest === 1 ? "" : "s"} ${direction}`;
}

export function evaluateArrival(input: ArrivalInput): ArrivalEvaluation {
  const operands: ArrivalOperands = {
    scheduled: input.scheduled.trim(),
    observed: input.observed.trim(),
    nextDayArrival: input.nextDayArrival,
  };
  const head = operandsSentence(operands);
  const unknown = (reason: ArrivalUnknownReason): ArrivalUnknown => ({
    kind: "unknown",
    ...operands,
    reason,
    sentence: `${head}. The delay is unknown — ${UNKNOWN_REASONS[reason]}.`,
  });

  if (input.source === "missing") return unknown("feed-missing");
  if (input.source === "unhealthy") return unknown("feed-unhealthy");
  if (operands.scheduled === "" || operands.observed === "") {
    return unknown("times-incomplete");
  }
  const scheduled = parseClockMinutes(operands.scheduled);
  const observed = parseClockMinutes(operands.observed);
  if (scheduled === null || observed === null) {
    return unknown("times-unreadable");
  }
  const observedMinutes =
    observed + (operands.nextDayArrival ? MINUTES_PER_DAY : 0);
  const minutes = observedMinutes - scheduled;
  const direction: ArrivalDirection =
    minutes === 0 ? "on-time" : minutes > 0 ? "late" : "early";
  const delay = delayWords(minutes);
  return {
    kind: "measured",
    ...operands,
    minutes,
    direction,
    delay,
    sentence: `${head}. The arrival is ${delay}.`,
  };
}
