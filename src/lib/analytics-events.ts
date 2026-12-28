export const TRACKED_EVENTS: Record<string, readonly string[]> = {
  beta_challenge_copy: ["product"],
  bloxs_piece_source_download: ["product", "piece"],
  bloxs_takeaway_copy: ["product"],
  byo_note_captured: ["product", "kind"],
  byo_piece_checked: ["product", "verdict"],
  byo_qart_text_checked: ["product", "version"],
  byo_times_checked: ["product", "kind", "verdict"],
  contact_form_submit: ["interest", "hasTried", "hasBrief", "hasShortlist"],
  contact_letter_seeded: ["interest", "hasTried", "hasBrief", "hasShortlist"],
  fit_try_inline_open: ["product"],
  gambit_own_position_move: ["card"],
  gambit_rulesheet_download: ["product"],
  home_entry_action: ["action"],
  pond_calendar_download: ["product", "notes"],
  pond_import_calendar_download: ["product"],
  pond_import_note_download: ["product"],
  pond_own_calendar_download: ["product"],
  pond_own_note_download: ["product"],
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

const BLOB_FIELDS = [
  "product",
  "kind",
  "verdict",
  "action",
  "piece",
  "card",
  "outcome",
  "interest",
] as const;

const FLAG_FIELDS = ["hasTried", "hasBrief", "hasShortlist"] as const;

const DOUBLE_FIELDS = ["version", "printWidthMm", "notes"] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isAllowedScalar(value: unknown): value is AnalyticsEventValue {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    isFiniteNumber(value)
  );
}

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function isAllowedString(value: string): boolean {
  return (
    value.length <= ANALYTICS_EVENT_STRING_LIMIT &&
    !hasControlCharacter(value)
  );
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
      if (!isAllowedScalar(entry)) return { ok: false };
      if (typeof entry === "string" && !isAllowedString(entry)) {
        return { ok: false };
      }
      data[key] = entry;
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
  if (value === true || value === "true") return "true";
  if (value === false || value === "false") return "false";
  return null;
}

function doubleValue(value: AnalyticsEventValue | undefined): number {
  return isFiniteNumber(value) ? value : -1;
}

export function analyticsDataPoint(event: AnalyticsEvent): AnalyticsDataPoint {
  const data = event.data ?? {};
  const blobs: Array<string | null> = [event.name];
  for (const field of BLOB_FIELDS) {
    blobs.push(blobValue(data[field]));
  }
  for (const field of FLAG_FIELDS) {
    blobs.push(flagValue(data[field]));
  }
  const doubles = [1];
  for (const field of DOUBLE_FIELDS) {
    doubles.push(doubleValue(data[field]));
  }
  return { blobs, doubles, indexes: [event.name] };
}
