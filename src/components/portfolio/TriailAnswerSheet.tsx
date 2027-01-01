"use client";

import { useState, useSyncExternalStore } from "react";
import {
  TRIAIL_EXAMPLE,
  evaluateTriailMarks,
  type TriailMark,
} from "@/lib/triail-grading";
import { trackEvent } from "@/lib/track-event";
import { verdictLetterHref } from "@/lib/try-verdict-letter";
import { tryLetterBriefHref } from "@/lib/try-takeaway";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const MARKS: readonly { value: Exclude<TriailMark, null>; label: string }[] = [
  { value: "right", label: "Right" },
  { value: "wrong", label: "Wrong" },
  { value: "unsure", label: "Unsure" },
];

const INPUT_CLASS =
  "mt-1 h-4 w-4 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed";

const DOOR_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

export function TriailAnswerSheet() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [marks, setMarks] = useState<Record<string, TriailMark>>({});
  const first = marks[TRIAIL_EXAMPLE.answers[0].id] ?? null;
  const second = marks[TRIAIL_EXAMPLE.answers[1].id] ?? null;
  const verdict = evaluateTriailMarks(first, second);
  const completed =
    verdict.state === "separating" || verdict.state === "not-separating";
  const letterHref = completed
    ? verdictLetterHref(tryLetterBriefHref("triail"), "triail", verdict.state)
    : null;

  function mark(answerId: string, value: TriailMark) {
    setMarks((current) => ({ ...current, [answerId]: value }));
  }

  function handleAddVerdictToLetter() {
    if (!completed) return;
    trackEvent("try_verdict_letter_open", {
      product: "triail",
      kind: verdict.state,
    });
  }

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Local, illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Grade the two answers against the stated key. The point is the
          discipline: a separating row is evidence on this sheet, not a model
          winner.
        </p>
      </div>
      <div className="p-5 md:p-6">
        <div className="max-w-[62ch] border-l border-foreground/30 pl-4">
          <p className="plastic-label m-0 text-foreground/60">Question</p>
          <p className="m-0 mt-2 font-sans text-body leading-relaxed">{TRIAIL_EXAMPLE.question}</p>
          <p className="m-0 mt-2 font-mono text-meta leading-relaxed text-foreground/65">
            Key: {TRIAIL_EXAMPLE.key}
          </p>
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {TRIAIL_EXAMPLE.answers.map((answer) => (
            <fieldset key={answer.id} className="m-0 min-w-0 border border-foreground/10 p-4">
              <legend className="plastic-label px-1 text-foreground/60">{answer.label}</legend>
              <p className="m-0 font-sans text-small leading-relaxed text-foreground/85">{answer.text}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                {MARKS.map((option) => (
                  <label key={option.value} className="flex min-h-[44px] cursor-pointer items-center gap-2 font-mono text-meta text-foreground/80">
                    <input
                      type="radio"
                      name={`triail-${answer.id}`}
                      value={option.value}
                      checked={marks[answer.id] === option.value}
                      disabled={!hydrated}
                      onChange={() => mark(answer.id, option.value)}
                      className={INPUT_CLASS}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="mt-6 border-t border-foreground/10 pt-5">
          <p role="status" aria-live="polite" className="plastic-label m-0 text-foreground/75">
            {verdict.headline}
          </p>
          <p className="m-0 mt-3 max-w-[62ch] font-mono text-meta leading-relaxed text-foreground/70">
            {verdict.detail}
          </p>
          {letterHref !== null ? (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <a
                href={letterHref}
                onClick={handleAddVerdictToLetter}
                className={DOOR_CLASS}
              >
                Add this verdict to my letter
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
