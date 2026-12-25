import { CONTACT_MESSAGE_LIMIT } from "./try-letter-brief";

export type CommissionBriefPlacementOutcome =
  | "placed"
  | "replaced"
  | "unchanged"
  | "overflow";

export interface CommissionBriefPlacement {
  message: string;
  outcome: CommissionBriefPlacementOutcome;
}

function singleOccurrenceIndex(message: string, previous: string): number | null {
  const first = message.indexOf(previous);
  if (first < 0) return null;
  if (message.indexOf(previous, first + 1) >= 0) return null;
  return first;
}

function appendSeparator(message: string): string {
  if (/\n[ \t]*\n$/.test(message)) return "";
  if (/\n[ \t]*$/.test(message)) return "\n";
  return "\n\n";
}

export function placeCommissionBrief(
  message: string,
  text: string,
  previous: string | null,
): CommissionBriefPlacement {
  if (text.trim() === "") return { message, outcome: "unchanged" };

  if (message.trim() === "") {
    if (text.length > CONTACT_MESSAGE_LIMIT) {
      return { message, outcome: "overflow" };
    }
    return { message: text, outcome: "placed" };
  }

  const previousIndex = previous
    ? singleOccurrenceIndex(message, previous)
    : null;
  if (previousIndex !== null && previous) {
    const replaced =
      message.slice(0, previousIndex) +
      text +
      message.slice(previousIndex + previous.length);
    if (replaced === message) return { message, outcome: "unchanged" };
    if (replaced.length > CONTACT_MESSAGE_LIMIT) {
      return { message, outcome: "overflow" };
    }
    return { message: replaced, outcome: "replaced" };
  }

  const appended = `${message}${appendSeparator(message)}${text}`;
  if (appended.length > CONTACT_MESSAGE_LIMIT) {
    return { message, outcome: "overflow" };
  }
  return { message: appended, outcome: "placed" };
}
