import { siteOrigin } from "./site-origin.ts";

export const COPY_STATUS_RESET_MS = 2000;

export type CopyStatus = "idle" | "copied" | "manual";

export interface CopyState {
  status: CopyStatus;
  attempt: number;
  manualUrl: string;
}

export const initialCopyState: CopyState = {
  status: "idle",
  attempt: 0,
  manualUrl: "",
};

function normalizePeekHref(href: string): string {
  const value = href.trim();
  const path = value.split(/[?#]/, 1)[0] ?? "";
  if (!path.startsWith("/")) return "/";
  return path;
}

function parseLoopbackHost(
  hostHeader: string | null | undefined,
): { hostname: string; port: string } | null {
  if (typeof hostHeader !== "string") return null;
  const value = hostHeader.trim();
  if (value === "" || value.includes("/") || value.includes("\\") || value.includes("@")) {
    return null;
  }

  let hostname = "";
  let port = "";
  if (value.startsWith("[")) {
    const close = value.indexOf("]");
    if (close === -1) return null;
    hostname = value.slice(1, close);
    const rest = value.slice(close + 1);
    if (rest === "") {
      port = "";
    } else if (rest.startsWith(":") && /^\d+$/.test(rest.slice(1))) {
      port = rest.slice(1);
    } else {
      return null;
    }
  } else {
    const firstColon = value.indexOf(":");
    if (firstColon === -1) {
      hostname = value;
    } else if (firstColon !== value.lastIndexOf(":")) {
      return null;
    } else {
      hostname = value.slice(0, firstColon);
      const rest = value.slice(firstColon + 1);
      if (!/^\d+$/.test(rest)) return null;
      port = rest;
    }
  }

  if (!isLoopbackHostname(hostname)) return null;
  if (port !== "") {
    const portNumber = Number(port);
    if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
      return null;
    }
  }
  return { hostname: hostname.toLowerCase(), port };
}

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  if (normalized === "localhost" || normalized === "localhost.localdomain") {
    return true;
  }
  if (normalized.endsWith(".localhost")) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalized)) {
    const parts = normalized.split(".").map((part) => Number(part));
    if (parts.some((part) => part > 255)) return false;
    return parts[0] === 127 || parts[0] === 0;
  }
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return true;
  if (normalized === "::") return true;
  const mapped = normalized.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) {
    const parts = mapped[1].split(".").map((part) => Number(part));
    if (parts.some((part) => part > 255)) return false;
    return parts[0] === 127;
  }
  return false;
}

function formatLoopbackOrigin(host: { hostname: string; port: string }): string {
  const name = host.hostname.includes(":") ? `[${host.hostname}]` : host.hostname;
  return host.port === "" ? `http://${name}` : `http://${name}:${host.port}`;
}

export function resolvePeekShareUrl(
  href: string,
  configuredOrigin: string | null | undefined,
  hostHeader: string | null | undefined,
): string {
  const path = normalizePeekHref(href);
  const configured = siteOrigin(configuredOrigin);
  if (configured) return `${configured}${path}`;

  const loopback = parseLoopbackHost(hostHeader);
  if (loopback) return `${formatLoopbackOrigin(loopback)}${path}`;

  return path;
}

export function beginCopyAttempt(state: CopyState): CopyState {
  return { status: "idle", attempt: state.attempt + 1, manualUrl: "" };
}

export function resolveCopySuccess(
  state: CopyState,
  attempt: number,
): CopyState {
  if (attempt !== state.attempt) return state;
  return { status: "copied", attempt: state.attempt, manualUrl: "" };
}

export function resolveCopyFailure(
  state: CopyState,
  attempt: number,
  url: string,
): CopyState {
  if (attempt !== state.attempt) return state;
  return { status: "manual", attempt: state.attempt, manualUrl: url };
}

export function expireCopyStatus(
  state: CopyState,
  attempt: number,
): CopyState {
  if (attempt !== state.attempt) return state;
  if (state.status !== "copied") return state;
  return { status: "idle", attempt: state.attempt, manualUrl: "" };
}
