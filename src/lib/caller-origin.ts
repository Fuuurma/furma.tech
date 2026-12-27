export type HeaderReader = { get(name: string): string | null | undefined };

const MAX_LEN = 45;

export function resolveCallerOrigin(headers: HeaderReader): string {
  const names = [
    "cf-connecting-ip",
    "x-vercel-forwarded-for",
    "x-forwarded-for",
    "x-real-ip",
  ];
  for (const name of names) {
    const raw = headers.get(name);
    if (raw === null || raw === undefined) continue;
    if (trimAsciiSpaces(raw) === "") continue;
    const candidate =
      name === "x-forwarded-for" ? rightmostHop(raw) : trimAsciiSpaces(raw);
    const normalized = normalizeIp(candidate);
    return normalized ?? "anonymous";
  }
  return "anonymous";
}

function trimAsciiSpaces(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === " ") {
    start += 1;
  }
  while (end > start && value[end - 1] === " ") {
    end -= 1;
  }
  return value.slice(start, end);
}

function rightmostHop(value: string): string {
  const parts = value.split(",");
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const part = trimAsciiSpaces(parts[i]);
    if (part !== "") return part;
  }
  return "";
}

function normalizeIp(value: string): string | null {
  if (value.length === 0 || value.length > MAX_LEN) return null;
  if (hasBadChars(value)) return null;
  const stripped = stripPortAndBrackets(value);
  if (stripped === null) return null;
  if (stripped.length === 0 || stripped.length > MAX_LEN) return null;
  if (isValidIpv4(stripped)) return stripped;
  const lower = stripped.toLowerCase();
  if (isValidIpv6(lower)) return lower;
  return null;
}

function hasBadChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) return true;
  }
  return false;
}

function stripPortAndBrackets(value: string): string | null {
  if (value.startsWith("[")) {
    const close = value.indexOf("]");
    if (close === -1) return null;
    const inside = value.slice(1, close);
    const rest = value.slice(close + 1);
    if (rest === "") return inside;
    if (rest.startsWith(":")) {
      const port = rest.slice(1);
      if (port.length > 0 && /^[0-9]+$/.test(port)) return inside;
    }
    return null;
  }
  const firstColon = value.indexOf(":");
  if (firstColon === -1) return value;
  if (firstColon !== value.lastIndexOf(":")) return value;
  const left = value.slice(0, firstColon);
  const right = value.slice(firstColon + 1);
  if (right.length > 0 && /^[0-9]+$/.test(right) && left.includes(".")) {
    return left;
  }
  return value;
}

function isValidIpv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (part.length === 0 || part.length > 3) return false;
    if (!/^[0-9]+$/.test(part)) return false;
    if (part.length > 1 && part.startsWith("0")) return false;
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }
  return true;
}

function isValidIpv6(value: string): boolean {
  if (value.length < 2) return false;
  if (!/^[0-9a-f:.]+$/.test(value)) return false;
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    if (lastColon < 0) return false;
    const tail = value.slice(lastColon + 1);
    if (!isValidIpv4(tail)) return false;
    const head = value.slice(0, lastColon);
    if (head === "") return false;
    if (head === ":") {
      return value.startsWith("::");
    }
    if (head.endsWith(":")) {
      const normalized = head.slice(0, -1);
      return isValidIpv6Groups(normalized + "::", 6);
    }
    return isValidIpv6Groups(head, 6);
  }
  return isValidIpv6Groups(value, 8);
}

function isValidIpv6Groups(value: string, maxGroups: number): boolean {
  const double = value.indexOf("::");
  if (double !== -1) {
    if (double !== value.lastIndexOf("::")) return false;
    const left = value.slice(0, double);
    const right = value.slice(double + 2);
    const leftParts = splitIpv6Parts(left);
    const rightParts = splitIpv6Parts(right);
    if (leftParts === null || rightParts === null) return false;
    return leftParts.length + rightParts.length <= maxGroups - 1;
  }
  const parts = splitIpv6Parts(value);
  if (parts === null) return false;
  return parts.length === maxGroups;
}

function splitIpv6Parts(value: string): string[] | null {
  if (value === "") return [];
  const parts = value.split(":");
  for (const part of parts) {
    if (!isHexGroup(part)) return null;
  }
  return parts;
}

function isHexGroup(value: string): boolean {
  return value.length >= 1 && value.length <= 4 && /^[0-9a-f]+$/.test(value);
}
