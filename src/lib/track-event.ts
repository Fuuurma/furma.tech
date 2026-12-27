/**
 * Track custom events
 * Usage: trackEvent('contact_form_submit', { product: 'restauManager' })
 */
type PendingEvent = { name: string; data?: Record<string, string | number | boolean | null> };

const pending: PendingEvent[] = [];
let furtherAttempts = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function isAllowedValue(value: unknown): value is string | number | boolean | null {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function normalizeData(
  data: Record<string, unknown> | undefined,
): Record<string, string | number | boolean | null> | undefined {
  if (data === undefined) return undefined;
  let out: Record<string, string | number | boolean | null> | undefined;
  for (const key of Object.keys(data)) {
    const value = data[key];
    if (isAllowedValue(value)) {
      (out ??= {})[key] = value;
    } else if (Array.isArray(value)) {
      let ok = true;
      for (let i = 0; i < value.length; i += 1) {
        if (!isAllowedValue(value[i])) {
          ok = false;
          break;
        }
      }
      if (ok) {
        (out ??= {})[key] = (value as Array<string | number | boolean | null>).join(",");
      }
    }
  }
  return out;
}

function send(name: string, data: Record<string, string | number | boolean | null> | undefined): void {
  const va = (window as unknown as { va?: (...args: unknown[]) => void }).va;
  if (!va) return;
  if (data === undefined) {
    va("event", { name });
  } else {
    va("event", { name, data });
  }
}

function stopTimer(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function resetQueue(): void {
  stopTimer();
  furtherAttempts = 0;
}

function flush(): void {
  if (typeof window === "undefined" || !(window as unknown as { va?: unknown }).va) return;
  stopTimer();
  furtherAttempts = 0;
  while (pending.length > 0) {
    const event = pending.shift();
    if (!event) break;
    try {
      send(event.name, event.data);
    } catch {
      return;
    }
  }
}

function schedule(delay: number): void {
  if (timer !== null) return;
  timer = setTimeout(() => {
    timer = null;
    try {
      if (typeof window !== "undefined" && (window as unknown as { va?: unknown }).va) {
        flush();
        return;
      }
      if (furtherAttempts >= 8) {
        pending.length = 0;
        furtherAttempts = 0;
        return;
      }
      furtherAttempts += 1;
      schedule(250);
    } catch {
      pending.length = 0;
      furtherAttempts = 0;
      stopTimer();
    }
  }, delay);
}

export function trackEvent(eventName: string, data?: Record<string, unknown>) {
  try {
    if (typeof window === "undefined") return;
    const normalized = normalizeData(data);
    if ((window as unknown as { va?: unknown }).va) {
      if (pending.length > 0) {
        flush();
      } else {
        resetQueue();
      }
      send(eventName, normalized);
      return;
    }
    pending.push({ name: eventName, data: normalized });
    schedule(0);
  } catch {
    return;
  }
}

export const TRACKED_EVENTS: Record<string, readonly string[]> = {
  beta_challenge_copy: ["product"],
  bloxs_piece_source_download: ["product", "piece"],
  bloxs_takeaway_copy: ["product"],
  byo_note_captured: ["product", "kind"],
  byo_piece_checked: ["product", "verdict"],
  byo_qart_text_checked: ["product", "version"],
  byo_times_checked: ["product", "kind", "verdict"],
  commission_brief_used: ["interest"],
  contact_form_submit: ["interest", "hasTried", "hasBrief", "hasShortlist"],
  contact_letter_seeded: ["interest", "hasTried", "hasBrief", "hasShortlist"],
  evaluation_room_copy: ["products"],
  evaluation_room_letter_seed: ["products"],
  evaluation_room_open: ["products"],
  fit_check_commission_handoff: ["proof"],
  fit_try_inline_open: ["product"],
  gambit_own_position_move: ["card"],
  gambit_rulesheet_download: ["product"],
  home_entry_action: ["action"],
  pond_calendar_download: ["product", "notes"],
  pond_import_calendar_download: ["product"],
  pond_import_note_download: ["product"],
  pond_own_calendar_download: ["product"],
  pond_own_note_download: ["product"],
  proof_sheet_print: ["count", "ids"],
  qart_print_sheet_download: ["printWidthMm", "verdict"],
  renfe_route_brief_copy: ["product"],
  showcase_circuit_complete: ["product"],
  showcase_circuit_step_open: ["product"],
  try_link_copy: ["product"],
  try_packet_download: ["count"],
  try_shortlist_letter_started: ["count", "ids"],
  try_shortlist_link_copy: ["count"],
  try_verdict_letter_open: ["product", "kind"],
  ttt_handout_download: ["product"],
  vanishing_game_finish: ["product", "outcome"],
};
