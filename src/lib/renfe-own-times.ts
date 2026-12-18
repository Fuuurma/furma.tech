import {
  dayAssumption,
  evaluateArrival,
  type ArrivalEvaluation,
  type ObservationSource,
} from "@/lib/renfe-measurement";

export interface OwnArrivalInput {
  readonly scheduled: string;
  readonly observed: string;
  readonly nextDay: boolean;
  readonly source: ObservationSource;
}

export interface OwnArrivalEvaluation extends ArrivalEvaluation {
  readonly nextDay: boolean;
}

export const OWN_ARRIVAL_FOOTER =
  "Local arithmetic only — no live feed claim, nothing saved.";

export function evaluateOwnArrival(
  input: OwnArrivalInput,
): OwnArrivalEvaluation {
  return {
    ...evaluateArrival(
      input.scheduled,
      input.observed,
      input.nextDay,
      input.source,
    ),
    nextDay: input.nextDay,
  };
}

export function composeOwnArrivalNote(
  evaluation: OwnArrivalEvaluation,
): string {
  return [
    evaluation.statement,
    dayAssumption(evaluation.nextDay),
    OWN_ARRIVAL_FOOTER,
  ].join("\n");
}

export interface OwnArrivalClipboard {
  writeText(text: string): Promise<void>;
}

export type OwnArrivalCopyOutcome =
  | { readonly kind: "copied" }
  | { readonly kind: "manual" };

export interface OwnArrivalCopyHandoff {
  copy(
    text: string,
    onOutcome: (outcome: OwnArrivalCopyOutcome) => void,
  ): boolean;
  invalidate(): void;
}

function browserClipboard(): OwnArrivalClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

export function createOwnArrivalCopyHandoff(
  getClipboard: () => OwnArrivalClipboard | null | undefined = browserClipboard,
): OwnArrivalCopyHandoff {
  let generation = 0;
  let writing = false;
  return {
    copy(text, onOutcome) {
      if (writing) return false;
      writing = true;
      const ticket = generation;
      const settle = (outcome: OwnArrivalCopyOutcome) => {
        writing = false;
        if (ticket === generation) onOutcome(outcome);
      };
      let clipboard: OwnArrivalClipboard | null | undefined;
      try {
        clipboard = getClipboard();
      } catch {
        clipboard = undefined;
      }
      if (!clipboard || typeof clipboard.writeText !== "function") {
        settle({ kind: "manual" });
        return false;
      }
      let pending: Promise<void>;
      try {
        pending = clipboard.writeText(text);
      } catch {
        settle({ kind: "manual" });
        return false;
      }
      void Promise.resolve(pending).then(
        () => settle({ kind: "copied" }),
        () => settle({ kind: "manual" }),
      );
      return true;
    },
    invalidate() {
      generation += 1;
    },
  };
}
