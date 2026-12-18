import type { ContactFormData } from "./schemas";

export type ContactInterest = ContactFormData["interest"];
export type ContactTried = Exclude<ContactInterest, "all">;

export interface ContactLocation {
  contact: boolean;
  interest: ContactInterest;
  tried?: ContactTried;
}

export interface ContactInterestField {
  safeParse(input: unknown): { success: boolean; data?: ContactInterest };
}

const CONTACT_ANCHOR = "#contact";
const GENERAL_INTEREST: ContactInterest = "all";
const MAX_TRIED_LENGTH = 64;

function anchorParams(hash: string): URLSearchParams | null {
  if (hash === CONTACT_ANCHOR) return new URLSearchParams();
  if (hash.startsWith(`${CONTACT_ANCHOR}?`)) {
    return new URLSearchParams(hash.slice(CONTACT_ANCHOR.length + 1));
  }
  return null;
}

function coerceInterest(
  field: ContactInterestField,
  raw: string | null,
): ContactInterest {
  const parsed = field.safeParse(raw ?? undefined);
  return parsed.success && parsed.data !== undefined
    ? parsed.data
    : GENERAL_INTEREST;
}

function coerceTried(
  field: ContactInterestField,
  raw: string | null,
): ContactTried | undefined {
  if (!raw || raw.length > MAX_TRIED_LENGTH) return undefined;
  const parsed = field.safeParse(raw);
  return parsed.success && parsed.data !== undefined && parsed.data !== "all"
    ? parsed.data
    : undefined;
}

export function parseContactLocation(
  parts: { search: string | URLSearchParams; hash: string },
  interestField: ContactInterestField,
): ContactLocation {
  const params = anchorParams(parts.hash);
  if (!params) return { contact: false, interest: GENERAL_INTEREST };

  let raw: string | null;
  if (params.has("interest")) {
    raw = params.get("interest");
  } else {
    const search =
      typeof parts.search === "string"
        ? new URLSearchParams(parts.search)
        : parts.search;
    raw = search.get("interest");
  }
  const tried = coerceTried(interestField, params.get("tried"));
  return {
    contact: true,
    interest: coerceInterest(interestField, raw),
    ...(tried ? { tried } : {}),
  };
}

export function contactLocationUrl(
  location: { pathname: string; search: string; hash: string },
  desired: ContactLocation,
): string | null {
  const current = `${location.pathname}${location.search}${location.hash}`;

  if (!desired.contact) {
    if (!anchorParams(location.hash)) return null;
    const search = new URLSearchParams(location.search);
    search.delete("interest");
    search.delete("tried");
    const query = search.toString();
    const url = `${location.pathname}${query ? `?${query}` : ""}`;
    return url === current ? null : url;
  }

  const params = anchorParams(location.hash) ?? new URLSearchParams();
  params.delete("interest");
  params.delete("tried");
  if (desired.interest !== GENERAL_INTEREST) {
    params.set("interest", desired.interest);
  }
  if (desired.tried) {
    params.set("tried", desired.tried);
  }
  const fragment = params.toString();
  const hash = fragment ? `${CONTACT_ANCHOR}?${fragment}` : CONTACT_ANCHOR;

  const search = new URLSearchParams(location.search);
  search.delete("interest");
  search.delete("tried");
  const query = search.toString();
  const url = `${location.pathname}${query ? `?${query}` : ""}${hash}`;
  return url === current ? null : url;
}
