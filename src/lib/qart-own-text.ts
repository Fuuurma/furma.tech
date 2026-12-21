export const BYTE_MODE_EC_M_CAPACITY: readonly number[] = [
  14, 26, 42, 62, 84, 106, 122, 152, 180, 213,
];

const QR_MODULES_BASE = 17;

const QR_MODULES_PER_VERSION = 4;

export type MinimumVersionResult =
  | { readonly kind: "version"; readonly version: number }
  | { readonly kind: "too-long" };

export type OwnTextVersion =
  | { readonly kind: "empty" }
  | {
      readonly kind: "version";
      readonly version: number;
      readonly versionModules: number;
      readonly bytes: number;
      readonly capacity: number;
    }
  | { readonly kind: "too-long"; readonly bytes: number; readonly maxBytes: number };

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function versionModulesFor(version: number): number {
  return QR_MODULES_BASE + QR_MODULES_PER_VERSION * version;
}

export function minimumVersionForBytes(bytes: number): MinimumVersionResult {
  const index = BYTE_MODE_EC_M_CAPACITY.findIndex((capacity) => bytes <= capacity);
  if (index === -1) return { kind: "too-long" };
  return { kind: "version", version: index + 1 };
}

export function deriveOwnTextVersion(text: string): OwnTextVersion {
  if (text.trim() === "") return { kind: "empty" };
  const bytes = utf8ByteLength(text);
  const minimum = minimumVersionForBytes(bytes);
  if (minimum.kind === "too-long") {
    return {
      kind: "too-long",
      bytes,
      maxBytes: BYTE_MODE_EC_M_CAPACITY[BYTE_MODE_EC_M_CAPACITY.length - 1],
    };
  }
  return {
    kind: "version",
    version: minimum.version,
    versionModules: versionModulesFor(minimum.version),
    bytes,
    capacity: BYTE_MODE_EC_M_CAPACITY[minimum.version - 1],
  };
}
