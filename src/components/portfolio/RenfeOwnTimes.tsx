"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEventHandler,
} from "react";
import { dayAssumption, type ObservationSource } from "@/lib/renfe-measurement";
import {
  OWN_ARRIVAL_FOOTER,
  composeOwnArrivalNote,
  createOwnArrivalCopyHandoff,
  evaluateOwnArrival,
  type OwnArrivalEvaluation,
  type OwnArrivalInput,
} from "@/lib/renfe-own-times";
import { trackEvent } from "@/lib/track-event";
import { verdictLetterHref } from "@/lib/try-verdict-letter";
import { tryLetterBriefHref } from "@/lib/try-takeaway";

export type RenfeOwnTimesState = OwnArrivalInput;

type CopyState = "idle" | "copied" | "manual";

interface RenfeOwnTimesViewProps {
  state: RenfeOwnTimesState;
  hydrated: boolean;
  result: OwnArrivalEvaluation | null;
  copyState: CopyState;
  onScheduled: (value: string) => void;
  onObserved: (value: string) => void;
  onNextDay: (checked: boolean) => void;
  onSource: (source: ObservationSource) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCopyNote: () => void;
  onAddVerdictToLetter: () => void;
}

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const INPUT_CLASS = [
  "mt-3 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function initialState(): RenfeOwnTimesState {
  return {
    scheduled: "",
    observed: "",
    nextDay: false,
    source: "available",
  };
}

export function RenfeOwnTimesView({
  state,
  hydrated,
  result,
  copyState,
  onScheduled,
  onObserved,
  onNextDay,
  onSource,
  onSubmit,
  onCopyNote,
  onAddVerdictToLetter,
}: RenfeOwnTimesViewProps) {
  const observationOff = state.source !== "available";
  const note = result === null ? null : composeOwnArrivalNote(result);
  const letterHref =
    result === null
      ? null
      : verdictLetterHref(
          tryLetterBriefHref("putarenfe"),
          "putarenfe",
          result.kind,
        );

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Check your own arrival</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Enter the scheduled and observed times for your own train and see
          the honest verdict — the same local arithmetic, with the next-day
          rollover only when you ask for it. No live feed, no service claim,
          nothing stored or sent.
        </p>
      </div>

      {hydrated ? (
        <form onSubmit={onSubmit}>
          <div className="grid gap-6 p-5 md:p-6 sm:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="renfe-own-scheduled"
                className="plastic-label block"
              >
                Scheduled local time
              </label>
              <input
                id="renfe-own-scheduled"
                type="time"
                step={60}
                value={state.scheduled}
                onChange={(event) => onScheduled(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="renfe-own-observed"
                className="plastic-label block"
              >
                Observed local time
              </label>
              <input
                id="renfe-own-observed"
                type="time"
                step={60}
                value={state.observed}
                disabled={observationOff}
                onChange={(event) => onObserved(event.target.value)}
                className={INPUT_CLASS}
              />
              <label
                htmlFor="renfe-own-next-day"
                className="plastic-label mt-4 flex cursor-pointer items-start gap-3"
              >
                <input
                  id="renfe-own-next-day"
                  type="checkbox"
                  checked={state.nextDay}
                  disabled={observationOff}
                  onChange={(event) => onNextDay(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                />
                The observed arrival is on the next day
              </label>
            </div>
          </div>

          <fieldset className="border-t border-foreground/10 p-5 md:p-6">
            <legend className="plastic-label text-foreground/65">
              Observation state
            </legend>
            <div className="mt-4">
              <label
                htmlFor="renfe-own-source"
                className="plastic-label block"
              >
                Observation source
              </label>
              <select
                id="renfe-own-source"
                value={state.source}
                onChange={(event) =>
                  onSource(event.target.value as ObservationSource)
                }
                className={INPUT_CLASS}
              >
                <option value="available">Available</option>
                <option value="missing">Missing</option>
                <option value="unhealthy">Unhealthy</option>
              </select>
            </div>
          </fieldset>

          <div className="border-t border-foreground/10 p-5 md:p-6">
            <button type="submit" className={BUTTON_CLASS}>
              Check my times
            </button>
          </div>
        </form>
      ) : null}

      {result !== null && note !== null ? (
        <div className="border-t border-foreground/10 p-5 md:p-6">
          <p
            role="status"
            aria-live="polite"
            className="font-sans text-body leading-relaxed m-0 max-w-[62ch] text-foreground/80"
          >
            {result.statement}
          </p>
          <p className="plastic-label m-0 mt-3 text-foreground/60">
            {dayAssumption(result.nextDay)}
          </p>
          <p className="plastic-label m-0 mt-2 text-foreground/60">
            {OWN_ARRIVAL_FOOTER}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button type="button" onClick={onCopyNote} className={BUTTON_CLASS}>
              Copy note
            </button>
            {letterHref !== null ? (
              <a
                href={letterHref}
                onClick={onAddVerdictToLetter}
                className={BUTTON_CLASS}
              >
                Add this verdict to my letter
              </a>
            ) : null}
            <span
              role="status"
              aria-live="polite"
              className="font-mono text-small leading-relaxed text-foreground/75"
            >
              {copyState === "copied"
                ? "Note copied."
                : copyState === "manual"
                  ? "Copy failed — select the note below."
                  : ""}
            </span>
          </div>
          {copyState === "manual" ? (
            <textarea
              readOnly
              rows={5}
              value={note}
              onFocus={(event) => event.currentTarget.select()}
              aria-label="Copy the arrival note from here"
              className="mt-3 w-full resize-none border border-foreground/25 bg-transparent p-3 font-mono text-small leading-relaxed text-foreground"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function RenfeOwnTimes() {
  const hydrated = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const [state, setState] = useState<RenfeOwnTimesState>(initialState);
  const [result, setResult] = useState<OwnArrivalEvaluation | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [copyHandoff] = useState(() => createOwnArrivalCopyHandoff());

  useEffect(() => () => copyHandoff.invalidate(), [copyHandoff]);

  const edit = (patch: Partial<RenfeOwnTimesState>) => {
    setState((current) => ({ ...current, ...patch }));
    setResult(null);
    setCopyState("idle");
  };

  const handleSubmit: FormEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    const evaluation = evaluateOwnArrival(state);
    setResult(evaluation);
    setCopyState("idle");
    trackEvent("byo_times_checked", { product: "putarenfe", kind: evaluation.kind });
  };

  const handleCopyNote = () => {
    if (result === null) return;
    setCopyState("idle");
    copyHandoff.copy(composeOwnArrivalNote(result), (outcome) => {
      setCopyState(outcome.kind);
    });
  };

  const handleAddVerdictToLetter = () => {
    if (result === null) return;
    trackEvent("try_verdict_letter_open", {
      product: "putarenfe",
      kind: result.kind,
    });
  };

  return (
    <RenfeOwnTimesView
      state={state}
      hydrated={hydrated}
      result={result}
      copyState={copyState}
      onScheduled={(scheduled) => edit({ scheduled })}
      onObserved={(observed) => edit({ observed })}
      onNextDay={(nextDay) => edit({ nextDay })}
      onSource={(source) => edit({ source })}
      onSubmit={handleSubmit}
      onCopyNote={handleCopyNote}
      onAddVerdictToLetter={handleAddVerdictToLetter}
    />
  );
}
