import { decodeEvaluationRoom, encodeEvaluationRoom } from "./evaluation-room";
import {
  checkBloxsOwnPiece,
  type BloxsOwnPieceCheck,
  type BloxsOwnPieceInput,
} from "./bloxs-own-piece";

const CASE_PAGE = "/portfolio/bloxs";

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
