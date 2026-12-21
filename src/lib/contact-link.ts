import type { ContactFormData } from "./schemas";

export type ContactInterest = ContactFormData["interest"];

export interface ContactLocation {
  contact: boolean;
  interest: ContactInterest;
  brief?: string | null;
  shortlist?: string | null;
}

export interface ContactInterestField {
  safeParse(input: unknown): { success: boolean; data?: ContactInterest };
}

const CONTACT_ANCHOR = "#contact";
const GENERAL_INTEREST: ContactInterest = "all";
const MAX_BRIEF_LENGTH = 512;
const MAX_SHORTLIST_LENGTH = 512;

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
  const location: ContactLocation = {
    contact: true,
    interest: coerceInterest(interestField, raw),
  };
  const brief = params.get("brief");
  if (brief && brief.length <= MAX_BRIEF_LENGTH) location.brief = brief;
  const shortlist = params.get("shortlist");
  if (shortlist && shortlist.length <= MAX_SHORTLIST_LENGTH) {
    location.shortlist = shortlist;
  }
  return location;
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
    const query = search.toString();
    const url = `${location.pathname}${query ? `?${query}` : ""}`;
    return url === current ? null : url;
  }

  const params = anchorParams(location.hash) ?? new URLSearchParams();
  params.delete("interest");
  if (desired.interest !== GENERAL_INTEREST) {
    params.set("interest", desired.interest);
  }
  if (desired.brief) {
    params.set("brief", desired.brief);
  } else if (desired.brief === null) {
    params.delete("brief");
  }
  if (typeof desired.shortlist === "string") {
    params.set("shortlist", desired.shortlist);
  } else if (desired.shortlist === null) {
    params.delete("shortlist");
  }
  const fragment = params.toString();
  const hash = fragment ? `${CONTACT_ANCHOR}?${fragment}` : CONTACT_ANCHOR;

  const search = new URLSearchParams(location.search);
  search.delete("interest");
  const query = search.toString();
  const url = `${location.pathname}${query ? `?${query}` : ""}${hash}`;
  return url === current ? null : url;
}
