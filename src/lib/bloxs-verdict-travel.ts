import { decodeEvaluationRoom, encodeEvaluationRoom } from "./evaluation-room";
import { CONTACT_MESSAGE_LIMIT } from "./try-letter-brief";
import {
  checkBloxsOwnPiece,
  type BloxsOwnPieceCheck,
  type BloxsOwnPieceInput,
  type BloxsOwnPieceVerdict,
} from "./bloxs-own-piece";

const CASE_PAGE = "/portfolio/bloxs";
const MAX_VERDICT_PAYLOAD_LENGTH = 1200;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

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

interface BloxsVerdictPayload {
  readonly piece: string;
  readonly source: string;
  readonly verdict: BloxsOwnPieceVerdict;
  readonly gaps: readonly string[];
}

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

function isSafeText(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value !== value.toWellFormed()) return false;
  return !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/.test(value);
}

function normalizePayload(
  input: BloxsOwnPieceInput,
  check: BloxsOwnPieceCheck,
): BloxsVerdictPayload | null {
  const piece = input.piece.trim();
  if (piece === "" || !isSafeText(piece)) return null;
  const source = input.source.trim();
  if (!isSafeText(source)) return null;
  if (check.verdict !== "ready" && check.verdict !== "gaps") return null;
  if (!Array.isArray(check.gaps)) return null;
  if (!check.gaps.every((gap) => typeof gap === "string" && isSafeText(gap))) {
    return null;
  }
  if (check.verdict === "ready" && check.gaps.length !== 0) return null;
  if (check.verdict === "gaps" && check.gaps.length === 0) return null;
  return { piece, source, verdict: check.verdict, gaps: [...check.gaps] };
}

function encodePayload(payload: BloxsVerdictPayload): string | null {
  const json = JSON.stringify({
    p: payload.piece,
    s: payload.source,
    v: payload.verdict,
    g: payload.gaps,
  });
  const encoded = bytesToBase64Url(textEncoder.encode(json));
  if (encoded.length === 0 || encoded.length > MAX_VERDICT_PAYLOAD_LENGTH) {
    return null;
  }
  return encoded;
}

function decodePayload(encoded: string): BloxsVerdictPayload | null {
  if (
    typeof encoded !== "string" ||
    encoded.length === 0 ||
    encoded.length > MAX_VERDICT_PAYLOAD_LENGTH ||
    !BASE64URL_PATTERN.test(encoded)
  ) {
    return null;
  }
  const bytes = base64UrlToBytes(encoded);
  if (bytes === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(textDecoder.decode(bytes));
  } catch {
    return null;
  }
  if (!isRecord(parsed) || !hasExactKeys(parsed, ["p", "s", "v", "g"])) {
    return null;
  }
  const { p, s, v, g } = parsed;
  if (!isSafeText(p) || p.trim() === "" || p !== p.trim()) return null;
  if (!isSafeText(s) || s !== s.trim()) return null;
  if (v !== "ready" && v !== "gaps") return null;
  if (!Array.isArray(g) || !g.every((gap) => typeof gap === "string" && isSafeText(gap))) {
    return null;
  }
  if (v === "ready" && g.length !== 0) return null;
  if (v === "gaps" && g.length === 0) return null;
  const payload: BloxsVerdictPayload = { piece: p, source: s, verdict: v, gaps: g };
  if (encodePayload(payload) !== encoded) return null;
  const paragraph = composeBloxsVerdictParagraph(
    { piece: p, source: s, licence: "", mechanics: "", notTaken: "" },
    { verdict: v, gaps: g },
  );
  if (paragraph === null || paragraph.length > CONTACT_MESSAGE_LIMIT) return null;
  return payload;
}

export function encodeBloxsVerdict(
  input: BloxsOwnPieceInput,
  check: BloxsOwnPieceCheck | null,
): string | null {
  if (check === null) return null;
  const payload = normalizePayload(input, check);
  if (payload === null) return null;
  const encoded = encodePayload(payload);
  if (encoded === null) return null;
  if (decodePayload(encoded) === null) return null;
  const paragraph = composeBloxsVerdictParagraph(input, check);
  if (paragraph === null || paragraph.length > CONTACT_MESSAGE_LIMIT) return null;
  return encoded;
}

export function bloxsVerdictParagraphFromEncoded(encoded: string): string | null {
  const payload = decodePayload(encoded);
  if (payload === null) return null;
  return composeBloxsVerdictParagraph(
    {
      piece: payload.piece,
      source: payload.source,
      licence: "",
      mechanics: "",
      notTaken: "",
    },
    { verdict: payload.verdict, gaps: payload.gaps },
  );
}

export function composeBloxsVerdictParagraph(
  input: BloxsOwnPieceInput,
  check: BloxsOwnPieceCheck | null,
): string | null {
  const piece = input.piece.trim();
  if (piece === "" || check === null) return null;
  const source = input.source.trim();
  const studied = source === "" ? "" : `, studied from ${source}`;
  const verdict =
    check.verdict === "ready"
      ? "the record is ready — every field is named"
      : `the record still has gaps: ${check.gaps.join("; ")}`;
  return (
    `I checked my own Bloxs piece “${piece}”${studied}: ` +
    `${verdict}. The case page is ${CASE_PAGE}.`
  );
}

export function buildBloxsEvaluationRoomHref(
  input: BloxsOwnPieceInput,
): string | null {
  const piece = input.piece.trim();
  if (piece === "") return null;
  const verdict = checkBloxsOwnPiece(input).verdict;
  const encoded = encodeEvaluationRoom({
    need: "",
    productIds: ["bloxs"],
    renfe: { from: "", to: "", budgetMinutes: 15 },
    pond: { title: "", day: "today" },
    qart: { label: "", version: 1 },
    gambitNote: "",
    bloxs: { piece, verdict },
  });
  if (encoded === null) return null;
  const room = decodeEvaluationRoom(encoded);
  if (
    room === null ||
    room.bloxs.piece !== piece ||
    room.bloxs.verdict !== verdict
  ) {
    return null;
  }
  return `/portfolio${encoded}`;
}
