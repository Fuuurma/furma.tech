import { HOME_PROJECTS } from "./home-projects";
import type { PondDay } from "./pond-preview";
import { BYTE_MODE_EC_M_CAPACITY } from "./qart-own-text";
import {
  MAX_DELAY_BUDGET_MINUTES,
  MIN_DELAY_BUDGET_MINUTES,
  clampDelayBudgetMinutes,
} from "./renfe-delay-budget";
import type { BloxsOwnPieceVerdict } from "./bloxs-own-piece";
import { MAX_MOVES, type VanishingGameOutcome } from "./vanishing-game";

export const EVALUATION_ROOM_VERSION = 2;
export const EVALUATION_ROOM_HASH_PREFIX = "#evaluation-room=";
export const EVALUATION_ROOM_MAX_PAYLOAD_CHARS = 4096;
export const EVALUATION_ROOM_TEXT_LIMIT = 200;

export type EvaluationRoomPondDay = PondDay;

export interface EvaluationRoomRenfe {
  readonly from: string;
  readonly to: string;
  readonly budgetMinutes: number;
}

export interface EvaluationRoomPond {
  readonly title: string;
  readonly day: PondDay;
}

export interface EvaluationRoomQArt {
  readonly label: string;
  readonly version: number;
}

export interface EvaluationRoomBloxs {
  readonly piece: string;
  readonly verdict: BloxsOwnPieceVerdict;
}

export interface EvaluationRoomTtt {
  readonly outcome: VanishingGameOutcome | null;
  readonly moveCount: number;
}

export interface EvaluationRoomInput {
  readonly need: string;
  readonly productIds: readonly string[];
  readonly renfe: EvaluationRoomRenfe;
  readonly pond: EvaluationRoomPond;
  readonly qart: EvaluationRoomQArt;
  readonly gambitNote: string;
  readonly bloxs?: EvaluationRoomBloxs;
  readonly ttt?: EvaluationRoomTtt;
}

export interface EvaluationRoom extends EvaluationRoomInput {
  readonly bloxs: EvaluationRoomBloxs;
  readonly ttt: EvaluationRoomTtt;
}

const HOME_ID_ORDER: readonly string[] = HOME_PROJECTS.map(
  (project) => project.id,
);
const HOME_IDS: ReadonlySet<string> = new Set(HOME_ID_ORDER);
const MAX_QART_VERSION = BYTE_MODE_EC_M_CAPACITY.length;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const DISALLOWED_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

const ALL_DISALLOWED_CONTROLS = new RegExp(DISALLOWED_CONTROLS, "g");

const ROOM_KEYS = [
  "version",
  "need",
  "productIds",
  "renfe",
  "pond",
  "qart",
  "gambitNote",
] as const;
const RENFE_KEYS = ["from", "to", "budgetMinutes"] as const;
const POND_KEYS = ["title", "day"] as const;
const QART_KEYS = ["label", "version"] as const;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  const own = Object.keys(value);
  return (
    own.length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
  );
}

function utf8ByteLength(value: string): number {
  return textEncoder.encode(value).length;
}

function isPondDay(value: unknown): value is PondDay {
  return value === "today" || value === "tomorrow";
}

function isQartVersion(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_QART_VERSION
  );
}

function isBudgetMinutes(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_DELAY_BUDGET_MINUTES &&
    value <= MAX_DELAY_BUDGET_MINUTES
  );
}

function clampText(value: string): string {
  const clean = value.toWellFormed().replace(ALL_DISALLOWED_CONTROLS, "");
  if (utf8ByteLength(clean) <= EVALUATION_ROOM_TEXT_LIMIT) return clean;
  let clamped = "";
  let bytes = 0;
  for (const character of clean) {
    const size = utf8ByteLength(character);
    if (bytes + size > EVALUATION_ROOM_TEXT_LIMIT) break;
    clamped += character;
    bytes += size;
  }
  return clamped;
}

function isStoredText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value === value.toWellFormed() &&
    !DISALLOWED_CONTROLS.test(value) &&
    utf8ByteLength(value) <= EVALUATION_ROOM_TEXT_LIMIT
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (!BASE64URL_PATTERN.test(token) || token.length % 4 === 1) return null;
  const padded =
    token.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (token.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  if (bytesToBase64Url(bytes) !== token) return null;
  return bytes;
}

function encodeProductIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const wanted = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !HOME_IDS.has(item)) return null;
    wanted.add(item);
  }
  return HOME_ID_ORDER.filter((id) => wanted.has(id));
}

function parseProductIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > HOME_ID_ORDER.length) return null;
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !HOME_IDS.has(item) || seen.has(item)) {
      return null;
    }
    seen.add(item);
  }
  return HOME_ID_ORDER.filter((id) => seen.has(id));
}

function parseBloxs(value: unknown, mode: "encode" | "decode"): EvaluationRoomBloxs | null {
  if (value === undefined) return { piece: "", verdict: "gaps" };
  if (!isRecord(value) || !hasExactKeys(value, ["piece", "verdict"])) return null;
  const { piece, verdict } = value;
  if (typeof piece !== "string" || (verdict !== "ready" && verdict !== "gaps")) return null;
  if (mode === "decode" && !isStoredText(piece)) return null;
  return { piece: mode === "encode" ? clampText(piece) : piece, verdict };
}

function parseTtt(value: unknown, mode: "encode" | "decode"): EvaluationRoomTtt | null {
  if (value === undefined) return { outcome: null, moveCount: 0 };
  if (!isRecord(value) || !hasExactKeys(value, ["outcome", "moveCount"])) return null;
  const { outcome, moveCount } = value;
  if (mode === "encode" && outcome === null && moveCount === 0) return { outcome, moveCount };
  if (outcome !== "x-win" && outcome !== "o-win" && outcome !== "draw") return null;
  if (
    typeof moveCount !== "number" ||
    !Number.isInteger(moveCount) ||
    moveCount < 1 ||
    moveCount > MAX_MOVES
  ) return null;
  return { outcome, moveCount };
}

export function encodeEvaluationRoom(
  input: EvaluationRoomInput,
): string | null {
  try {
    if (!isRecord(input)) return null;
    if (typeof input.need !== "string") return null;
    const productIds = encodeProductIds(input.productIds);
    if (productIds === null) return null;
    const renfe = input.renfe;
    if (
      !isRecord(renfe) ||
      typeof renfe.from !== "string" ||
      typeof renfe.to !== "string" ||
      typeof renfe.budgetMinutes !== "number"
    ) {
      return null;
    }
    const pond = input.pond;
    if (
      !isRecord(pond) ||
      typeof pond.title !== "string" ||
      !isPondDay(pond.day)
    ) {
      return null;
    }
    const qart = input.qart;
    if (
      !isRecord(qart) ||
      typeof qart.label !== "string" ||
      !isQartVersion(qart.version)
    ) {
      return null;
    }
    if (typeof input.gambitNote !== "string") return null;
    const bloxs = parseBloxs(input.bloxs, "encode");
    const ttt = parseTtt(input.ttt, "encode");
    if (!bloxs || !ttt) return null;
    const payload = JSON.stringify({
      version: EVALUATION_ROOM_VERSION,
      need: clampText(input.need),
      productIds,
      renfe: {
        from: clampText(renfe.from),
        to: clampText(renfe.to),
        budgetMinutes: clampDelayBudgetMinutes(renfe.budgetMinutes),
      },
      pond: {
        title: clampText(pond.title),
        day: pond.day,
      },
      qart: {
        label: clampText(qart.label),
        version: qart.version,
      },
      gambitNote: clampText(input.gambitNote),
      bloxs: bloxs.piece === "" && bloxs.verdict === "gaps" ? undefined : bloxs,
      ttt: ttt.outcome === null ? undefined : ttt,
    });
    const encoded = `${EVALUATION_ROOM_HASH_PREFIX}${bytesToBase64Url(textEncoder.encode(payload))}`;
    if (encoded.length > EVALUATION_ROOM_MAX_PAYLOAD_CHARS) return null;
    return encoded;
  } catch {
    return null;
  }
}

function parseRoom(data: unknown): EvaluationRoom | null {
  if (!isRecord(data)) return null;
  if (data.version !== 1 && data.version !== EVALUATION_ROOM_VERSION) return null;
  const keys: string[] = [...ROOM_KEYS];
  if (data.version === EVALUATION_ROOM_VERSION) {
    if ("bloxs" in data) keys.push("bloxs");
    if ("ttt" in data) keys.push("ttt");
  }
  if (!hasExactKeys(data, keys)) return null;
  if (!isStoredText(data.need)) return null;
  const productIds = parseProductIds(data.productIds);
  if (productIds === null) return null;
  const renfe = data.renfe;
  if (!isRecord(renfe) || !hasExactKeys(renfe, RENFE_KEYS)) return null;
  if (
    !isStoredText(renfe.from) ||
    !isStoredText(renfe.to) ||
    !isBudgetMinutes(renfe.budgetMinutes)
  ) {
    return null;
  }
  const pond = data.pond;
  if (!isRecord(pond) || !hasExactKeys(pond, POND_KEYS)) return null;
  if (!isStoredText(pond.title) || !isPondDay(pond.day)) return null;
  const qart = data.qart;
  if (!isRecord(qart) || !hasExactKeys(qart, QART_KEYS)) return null;
  if (!isStoredText(qart.label) || !isQartVersion(qart.version)) return null;
  if (!isStoredText(data.gambitNote)) return null;
  const bloxs = parseBloxs(data.bloxs, "decode");
  const ttt = parseTtt(data.ttt, "decode");
  if (!bloxs || !ttt) return null;
  return {
    bloxs,
    ttt,
    need: data.need,
    productIds,
    renfe: {
      from: renfe.from,
      to: renfe.to,
      budgetMinutes: renfe.budgetMinutes,
    },
    pond: {
      title: pond.title,
      day: pond.day,
    },
    qart: {
      label: qart.label,
      version: qart.version,
    },
    gambitNote: data.gambitNote,
  };
}

export function decodeEvaluationRoom(payload: string): EvaluationRoom | null {
  try {
    if (typeof payload !== "string") return null;
    const hashAt = payload.indexOf("#");
    if (hashAt < 0) return null;
    const fragment = payload.slice(hashAt);
    if (!fragment.startsWith(EVALUATION_ROOM_HASH_PREFIX)) return null;
    if (fragment.length > EVALUATION_ROOM_MAX_PAYLOAD_CHARS) return null;
    const token = fragment.slice(EVALUATION_ROOM_HASH_PREFIX.length);
    if (token.length === 0) return null;
    const bytes = base64UrlToBytes(token);
    if (bytes === null) return null;
    const decoded = textDecoder.decode(bytes);
    return parseRoom(JSON.parse(decoded));
  } catch {
    return null;
  }
}
