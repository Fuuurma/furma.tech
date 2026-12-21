"use client";

import {
  useState,
  useSyncExternalStore,
  type FormEventHandler,
} from "react";
import {
  classifyDelay,
  evaluateRenfePattern,
  parseRenfeTimeLines,
  type RenfePatternEvaluation,
  type RenfeTimeParse,
} from "@/lib/renfe-times-pattern";
import { trackEvent } from "@/lib/track-event";

const EXAMPLE_PLACEHOLDER = "08:00 08:12\n08:30 08:45";

const INPUT_CLASS = [
  "mt-3 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function delayText(delayMinutes: number): string {
  const kind = classifyDelay(delayMinutes);
  if (kind === "on-time") return "on time (0 min)";
  if (kind === "early") return `${Math.abs(delayMinutes)} min early`;
  return `${delayMinutes} min late`;
}

function verdictSentence(
  result: RenfePatternEvaluation,
  budgetMinutes: number,
): string {
  const unknownLine =
    result.unknownCount === 0
      ? ""
      : ` ${result.unknownCount} ${
          result.unknownCount === 1 ? "line has" : "lines have"
        } no observed time.`;
  if (result.verdict === "unknown") {
    return `The pattern is unknown — no line has an observed time, so a ${budgetMinutes}-minute budget cannot be judged.`;
  }
  if (result.verdict === "all-within") {
    return `Every observed line fits the ${budgetMinutes}-minute delay you can absorb.${unknownLine}`;
  }
  if (result.verdict === "all-over") {
    return `Every observed line is over the ${budgetMinutes}-minute delay you can absorb.${unknownLine}`;
  }
  return `${result.overBudgetCount} of ${result.knownCount} observed lines are over the ${budgetMinutes}-minute delay you can absorb.${unknownLine}`;
}

export interface RenfeTimesPatternViewProps {
  text: string;
  budgetMinutes: number;
  hydrated: boolean;
  parsed: RenfeTimeParse | null;
  result: RenfePatternEvaluation | null;
  onText: (value: string) => void;
  onBudget: (value: number) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export function RenfeTimesPatternView({
  text,
  budgetMinutes,
  hydrated,
  parsed,
  result,
  onText,
  onBudget,
  onSubmit,
}: RenfeTimesPatternViewProps) {
  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Check your week of times</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Paste one scheduled and observed time per line and set the delay you
          can absorb. The pattern verdict comes from your own lines only.
        </p>
      </div>

      {hydrated ? (
        <form onSubmit={onSubmit}>
          <div className="grid gap-6 p-5 md:p-6 sm:grid-cols-[2fr_1fr]">
            <div className="min-w-0">
              <label
                htmlFor="renfe-pattern-times"
                className="plastic-label block"
              >
                Your train times
              </label>
              <textarea
                id="renfe-pattern-times"
                rows={5}
                value={text}
                placeholder={EXAMPLE_PLACEHOLDER}
                onChange={(event) => onText(event.target.value)}
                className={`${INPUT_CLASS} resize-y`}
              />
              <p className="plastic-label m-0 mt-2 text-foreground/60">
                One line per train: scheduled then observed, or - when the
                arrival was not recorded.
              </p>
            </div>
            <div className="min-w-0">
              <label
                htmlFor="renfe-pattern-budget"
                className="plastic-label block"
              >
                Absorbable delay (minutes)
              </label>
              <input
                id="renfe-pattern-budget"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={budgetMinutes}
                onChange={(event) => onBudget(Number(event.target.value))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="border-t border-foreground/10 p-5 md:p-6">
            <button type="submit" className={BUTTON_CLASS}>
              Check the pattern
            </button>
          </div>
        </form>
      ) : null}

      {parsed !== null && result !== null ? (
        <div className="border-t border-foreground/10 p-5 md:p-6">
          <div role="status" aria-live="polite">
            <ul className="m-0 list-none space-y-1 p-0 font-mono text-small leading-relaxed text-foreground/80">
              {parsed.pairs.map((pair, index) => (
                <li
                  key={`${index}-${pair.scheduledMinutes}-${pair.observedMinutes ?? "unknown"}`}
                >
                  Line {index + 1}:{" "}
                  {pair.observedMinutes === null
                    ? "unknown"
                    : delayText(pair.observedMinutes - pair.scheduledMinutes)}
                </li>
              ))}
            </ul>
            <p className="font-sans text-body leading-relaxed m-0 mt-4 max-w-[62ch] text-foreground/80">
              {verdictSentence(result, budgetMinutes)}
            </p>
            <p className="plastic-label m-0 mt-3 text-foreground/60">
              Median delay:{" "}
              {result.medianDelayMinutes === null
                ? "unknown"
                : delayText(result.medianDelayMinutes)}
              {" · "}
              Worst delay:{" "}
              {result.worstDelayMinutes === null
                ? "unknown"
                : delayText(result.worstDelayMinutes)}
            </p>
            {parsed.invalidCount > 0 ? (
              <p className="plastic-label m-0 mt-3 text-foreground/60">
                {parsed.invalidCount}{" "}
                {parsed.invalidCount === 1 ? "line" : "lines"} could not be read
                and {parsed.invalidCount === 1 ? "was" : "were"} left out.
              </p>
            ) : null}
            <p className="plastic-label m-0 mt-3 text-foreground/60">
              Local arithmetic on your pasted times only — no live feed, no service claim, nothing persisted.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function RenfeTimesPattern() {
  const hydrated = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const [text, setText] = useState("");
  const [budgetMinutes, setBudgetMinutes] = useState(15);
  const [parsed, setParsed] = useState<RenfeTimeParse | null>(null);
  const [result, setResult] = useState<RenfePatternEvaluation | null>(null);

  const editText = (value: string) => {
    setText(value);
    setParsed(null);
    setResult(null);
  };

  const editBudget = (value: number) => {
    setBudgetMinutes(
      Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0,
    );
    setParsed(null);
    setResult(null);
  };

  const handleSubmit: FormEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    const parsedLines = parseRenfeTimeLines(text);
    const evaluation = evaluateRenfePattern(parsedLines.pairs, budgetMinutes);
    setParsed(parsedLines);
    setResult(evaluation);
    const { verdict } = evaluation;
    trackEvent("byo_times_checked", { product: "putarenfe", kind: "pattern", verdict });
  };

  return (
    <RenfeTimesPatternView
      text={text}
      budgetMinutes={budgetMinutes}
      hydrated={hydrated}
      parsed={parsed}
      result={result}
      onText={editText}
      onBudget={editBudget}
      onSubmit={handleSubmit}
    />
  );
}
