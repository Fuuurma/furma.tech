import type { PortfolioExampleId } from "./portfolio-examples";
import type { ContactFormData } from "./schemas";

export type ContactInterest = ContactFormData["interest"];

export interface ContactLocation {
  contact: boolean;
  interest: ContactInterest;
  tried?: string;
}

export interface ContactInterestField {
  safeParse(input: unknown): { success: boolean; data?: ContactInterest };
}

const CONTACT_ANCHOR = "#contact";
const GENERAL_INTEREST: ContactInterest = "all";

const TRY_WRITE_SLUGS = {
  "tic-tac-toe": true,
  "gambit-deck": true,
  pond: true,
  qart: true,
  bloxs: true,
  putarenfe: true,
} satisfies Record<PortfolioExampleId, true>;
const MAX_TRIED_LENGTH = 64;

function isTryWriteSlug(raw: string): raw is PortfolioExampleId {
  return Object.hasOwn(TRY_WRITE_SLUGS, raw);
}

function coerceTried(
  raw: string | null | undefined,
): PortfolioExampleId | undefined {
  if (!raw || raw.length > MAX_TRIED_LENGTH) return undefined;
  return isTryWriteSlug(raw) ? raw : undefined;
}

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

  const search =
    typeof parts.search === "string"
      ? new URLSearchParams(parts.search)
      : parts.search;

  let raw: string | null;
  if (params.has("interest")) {
    raw = params.get("interest");
  } else {
    raw = search.get("interest");
  }

  const location: ContactLocation = {
    contact: true,
    interest: coerceInterest(interestField, raw),
  };
  const rawTried = params.has("tried")
    ? params.get("tried")
    : search.get("tried");
  const tried = coerceTried(rawTried);
  if (tried) location.tried = tried;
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
    search.delete("tried");
    const query = search.toString();
    const url = `${location.pathname}${query ? `?${query}` : ""}`;
    return url === current ? null : url;
  }

  const params = anchorParams(location.hash) ?? new URLSearchParams();
  const searchParams = new URLSearchParams(location.search);
  const preservedTried = params.has("tried")
    ? params.get("tried")
    : searchParams.get("tried");
  params.delete("interest");
  params.delete("tried");
  if (desired.interest !== GENERAL_INTEREST) {
    params.set("interest", desired.interest);
  }
  const tried = coerceTried(
    desired.tried !== undefined ? desired.tried : preservedTried,
  );
  if (tried) params.set("tried", tried);
  const fragment = params.toString();
  const hash = fragment ? `${CONTACT_ANCHOR}?${fragment}` : CONTACT_ANCHOR;

  searchParams.delete("interest");
  searchParams.delete("tried");
  const query = searchParams.toString();
  const url = `${location.pathname}${query ? `?${query}` : ""}${hash}`;
  return url === current ? null : url;
}
