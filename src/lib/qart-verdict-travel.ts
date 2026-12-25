import { decodeEvaluationRoom, encodeEvaluationRoom } from "./evaluation-room";
import {
  BYTE_MODE_EC_M_CAPACITY,
  type OwnTextVersion,
} from "./qart-own-text";
import type { ScanCheck } from "./qart-scan-check";

const MAX_QART_VERSION = BYTE_MODE_EC_M_CAPACITY.length;

export function composeQArtVerdictParagraph(
  label: string,
  derived: OwnTextVersion,
  check: ScanCheck | null,
): string | null {
  if (derived.kind !== "version" || check === null) return null;
  return (
    `${label} needs QR version ${derived.version}, the minimum that ` +
    `holds ${derived.bytes} of ${derived.capacity} UTF-8 bytes at ` +
    `error correction M in ${derived.versionModules} × ` +
    `${derived.versionModules} modules. At ${check.printWidthMm} mm ` +
    `print width: ${check.statement} ` +
    `The case page is /portfolio/qart.`
  );
}

export function buildQArtEvaluationRoomHref(
  label: string,
  version: number,
): string | null {
  if (
    typeof label !== "string" ||
    label.trim() === "" ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > MAX_QART_VERSION
  ) {
    return null;
  }
  const encoded = encodeEvaluationRoom({
    need: "",
    productIds: ["qart"],
    renfe: { from: "", to: "", budgetMinutes: 15 },
    pond: { title: "", day: "today" },
    qart: { label, version },
    gambitNote: "",
  });
  if (encoded === null) return null;
  const room = decodeEvaluationRoom(encoded);
  if (
    room === null ||
    room.qart.label !== label ||
    room.qart.version !== version
  ) {
    return null;
  }
  return `/portfolio${encoded}`;
}
