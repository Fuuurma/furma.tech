/**
 * Track custom events
 * Usage: trackEvent('contact_form_submit', { product: 'restauManager' })
 */
import { TRACKED_EVENTS } from "./analytics-events.ts";

type EventData = Record<string, string | number | boolean | null>;

const EVENT_ENDPOINT = "/api/events";

function isAllowedValue(value: unknown): value is string | number | boolean | null {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function normalizeData(
  eventName: string,
  data: Record<string, unknown> | undefined,
): EventData | undefined {
  if (data === undefined) return undefined;
  const allowedKeys = TRACKED_EVENTS[eventName];
  if (!allowedKeys) return undefined;
  let out: EventData | undefined;
  for (const key of Object.keys(data)) {
    if (!allowedKeys.includes(key)) continue;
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

function sendBeaconQueued(body: string): boolean {
  const nav = window.navigator as
    | { sendBeacon?: (url: string, data: Blob) => boolean }
    | undefined;
  if (!nav || typeof nav.sendBeacon !== "function") return false;
  try {
    return nav.sendBeacon(EVENT_ENDPOINT, new Blob([body], { type: "application/json" }));
  } catch {
    return false;
  }
}

export function trackEvent(eventName: string, data?: Record<string, unknown>) {
  try {
    if (typeof window === "undefined") return;
    if (!Object.hasOwn(TRACKED_EVENTS, eventName)) return;
    const normalized = normalizeData(eventName, data);
    const body =
      normalized === undefined
        ? JSON.stringify({ name: eventName })
        : JSON.stringify({ name: eventName, data: normalized });
    if (sendBeaconQueued(body)) return;
    void fetch(EVENT_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
      credentials: "omit",
    }).catch(() => undefined);
  } catch {
    return;
  }
}
