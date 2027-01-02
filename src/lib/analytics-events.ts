import { GAMBIT_CARDS } from "#gambit-turn";
import { BLOXS_PROVENANCE_SAMPLES } from "./bloxs-provenance.ts";
import { GAMBIT_PEEK_CARDS } from "./gambit-peek-cards.ts";
import { ALL_PROJECTS, HOME_PROJECTS } from "./home-projects.ts";
import { BYTE_MODE_EC_M_CAPACITY } from "./qart-own-text.ts";
import { QART_PRINT_WIDTHS_MM } from "./qart-scan-check.ts";

export const TRACKED_EVENTS: Record<string, readonly string[]> = {
  beta_challenge_copy: ["product"],
  bloxs_piece_source_download: ["product", "piece"],
  bloxs_takeaway_copy: ["product"],
  byo_note_captured: ["product", "kind"],
  byo_piece_checked: ["product", "verdict"],
  byo_qart_text_checked: ["product", "version"],
  byo_times_checked: ["product", "kind", "verdict"],
  contact_form_submit: ["interest", "hasTried", "hasBrief", "hasShortlist", "hasVerdict"],
  contact_letter_seeded: ["interest", "hasTried", "hasBrief", "hasShortlist", "hasVerdict"],
  gambit_own_position_move: ["card"],
  gambit_rulesheet_download: ["product"],
  home_entry_action: ["action"],
  home_product_open: ["product"],
  peek_link_copy: ["product"],
  peek_open: ["product"],
  pond_calendar_download: ["product", "notes"],
  pond_import_calendar_download: ["product"],
  pond_import_note_download: ["product"],
  pond_own_calendar_download: ["product"],
  pond_own_note_download: ["product"],
  qart_code_download: ["product", "version", "treatment"],
  qart_print_sheet_download: ["printWidthMm", "verdict"],
  renfe_route_brief_copy: ["product"],
  try_link_copy: ["product"],
  try_verdict_letter_open: ["product", "kind"],
  ttt_handout_download: ["product"],
  vanishing_game_finish: ["product", "outcome"],
};

export const ANALYTICS_EVENT_BODY_LIMIT = 2048;
export const ANALYTICS_EVENT_STRING_LIMIT = 96;

export type AnalyticsEventValue = string | number | boolean | null;

export interface AnalyticsEvent {
  name: string;
  data?: Record<string, AnalyticsEventValue>;
}

export type AnalyticsEventParse =
  | { ok: true; event: AnalyticsEvent }
  | { ok: false };

export interface AnalyticsDataPoint {
  blobs: Array<string | null>;
  doubles: number[];
  indexes: string[];
}

export const ANALYTICS_FIELD_SLOTS = [
  { field: "product", slot: "blob" },
  { field: "kind", slot: "blob" },
  { field: "verdict", slot: "blob" },
  { field: "action", slot: "blob" },
  { field: "piece", slot: "blob" },
  { field: "card", slot: "blob" },
  { field: "outcome", slot: "blob" },
  { field: "interest", slot: "blob" },
  { field: "hasTried", slot: "flag" },
  { field: "hasBrief", slot: "flag" },
  { field: "hasShortlist", slot: "flag" },
  { field: "version", slot: "double" },
  { field: "printWidthMm", slot: "double" },
  { field: "notes", slot: "double" },
  { field: "treatment", slot: "blob" },
  { field: "hasVerdict", slot: "flag" },
] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

const KNOWN_PRODUCTS = new Set(ALL_PROJECTS.map((project) => project.id));
const ADVERTISED_PRODUCTS = new Set(HOME_PROJECTS.map((project) => project.id));
const ADVERTISED_PRODUCT_EVENTS = new Set([
  "home_product_open",
  "peek_link_copy",
  "peek_open",
]);
const KNOWN_INTERESTS = new Set([
  ...HOME_PROJECTS.map((project) => project.id),
  "all",
]);
const KNOWN_KINDS = new Set([
  "import",
  "on-time",
  "early",
  "late",
  "unknown",
  "pattern",
  "comfortable",
  "tight",
  "too-small",
  "ready",
  "gaps",
]);
const KNOWN_VERDICTS = new Set([
  "ready",
  "gaps",
  "all-within",
  "some-over",
  "all-over",
  "unknown",
  "comfortable",
  "tight",
  "too-small",
]);
const KNOWN_ACTIONS = new Set(["projects", "contact"]);
const KNOWN_PIECES = new Set(
  BLOXS_PROVENANCE_SAMPLES.map((record) => record.piece),
);
const KNOWN_CARDS = new Set([
  ...GAMBIT_CARDS.map((card) => card.id),
  ...GAMBIT_PEEK_CARDS.map((card) => card.id),
]);
const KNOWN_OUTCOMES = new Set(["x-win", "o-win", "draw"]);
const KNOWN_PRINT_WIDTHS = new Set<number>(QART_PRINT_WIDTHS_MM);
const KNOWN_TREATMENTS = new Set(["plain"]);
const MAX_VERSION = BYTE_MODE_EC_M_CAPACITY.length;
const MAX_NOTES = 1000;

const STRING_FIELD_SETS: Record<string, ReadonlySet<string>> = {
  product: KNOWN_PRODUCTS,
  kind: KNOWN_KINDS,
  verdict: KNOWN_VERDICTS,
  action: KNOWN_ACTIONS,
  piece: KNOWN_PIECES,
  card: KNOWN_CARDS,
  outcome: KNOWN_OUTCOMES,
  interest: KNOWN_INTERESTS,
  treatment: KNOWN_TREATMENTS,
};

const FLAG_FIELDS = new Set(["hasTried", "hasBrief", "hasShortlist", "hasVerdict"]);

function isAllowedFieldValue(
  field: string,
  value: unknown,
): value is AnalyticsEventValue {
  const stringSet = STRING_FIELD_SETS[field];
  if (stringSet !== undefined) {
    return typeof value === "string" && stringSet.has(value);
  }
  if (FLAG_FIELDS.has(field)) {
    return typeof value === "boolean";
  }
  if (field === "version") {
    return (
      isFiniteNumber(value) &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= MAX_VERSION
    );
  }
  if (field === "printWidthMm") {
    return isFiniteNumber(value) && KNOWN_PRINT_WIDTHS.has(value);
  }
  if (field === "notes") {
    return (
      isFiniteNumber(value) &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= MAX_NOTES
    );
  }
  return false;
}

export function parseAnalyticsEventBody(text: string): AnalyticsEventParse {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (!isPlainObject(value)) return { ok: false };
  for (const key of Object.keys(value)) {
    if (key !== "name" && key !== "data") return { ok: false };
  }
  const name = value.name;
  if (typeof name !== "string" || !Object.hasOwn(TRACKED_EVENTS, name)) {
    return { ok: false };
  }
  const allowedKeys = TRACKED_EVENTS[name];
  let data: Record<string, AnalyticsEventValue> | undefined;
  if (Object.hasOwn(value, "data")) {
    const raw = value.data;
    if (!isPlainObject(raw)) return { ok: false };
    data = {};
    for (const [key, entry] of Object.entries(raw)) {
      if (!allowedKeys.includes(key)) return { ok: false };
      if (!isAllowedFieldValue(key, entry)) return { ok: false };
      data[key] = entry;
    }
  }
  if (ADVERTISED_PRODUCT_EVENTS.has(name)) {
    const product = data?.product;
    if (typeof product !== "string" || !ADVERTISED_PRODUCTS.has(product)) {
      return { ok: false };
    }
  }
  return data === undefined ? { ok: true, event: { name } } : { ok: true, event: { name, data } };
}

function blobValue(value: AnalyticsEventValue | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value;
  return String(value);
}

function flagValue(value: AnalyticsEventValue | undefined): string | null {
  if (value === true) return "true";
  if (value === false) return "false";
  return null;
}

function doubleValue(value: AnalyticsEventValue | undefined): number {
  return isFiniteNumber(value) ? value : -1;
}

export function analyticsDataPoint(event: AnalyticsEvent): AnalyticsDataPoint {
  const data = event.data ?? {};
  const blobs: Array<string | null> = [event.name];
  const doubles: number[] = [1];
  for (const { field, slot } of ANALYTICS_FIELD_SLOTS) {
    const value = data[field];
    if (slot === "blob") blobs.push(blobValue(value));
    else if (slot === "flag") blobs.push(flagValue(value));
    else doubles.push(doubleValue(value));
  }
  return { blobs, doubles, indexes: [event.name] };
}
