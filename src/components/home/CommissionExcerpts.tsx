"use client";

import { useMemo, useState } from "react";

import {
  EXCERPT_PASSAGE_LIMIT,
  EXCERPT_SOURCE_LIMIT,
  excerptApply,
  readExcerptSource,
  selectedExcerptGoal,
} from "@/lib/commission-excerpts";
import type { PortfolioExampleId } from "@/lib/portfolio-examples";
import { cn } from "@/lib/utils";

export function CommissionExcerpts({
  goal,
  proofId,
  timing,
  previewEdited,
  onApplyGoal,
}: {
  goal: string;
  proofId: string;
  timing: string;
  previewEdited: boolean;
  onApplyGoal: (goal: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [keepExisting, setKeepExisting] = useState(false);
  const [replaceEditedPreview, setReplaceEditedPreview] = useState(false);

  const parsed = useMemo(() => readExcerptSource(source), [source]);
  const proposedGoal = useMemo(
    () => selectedExcerptGoal(parsed, selectedIds),
    [parsed, selectedIds],
  );
  const apply = useMemo(
    () =>
      excerptApply({
        existingGoal: goal,
        source: parsed,
        selectedIds,
        keepExisting,
        proofId: proofId ? (proofId as PortfolioExampleId) : null,
        timing,
        previewEdited,
        replaceEditedPreview,
      }),
    [
      goal,
      parsed,
      selectedIds,
      keepExisting,
      proofId,
      timing,
      previewEdited,
      replaceEditedPreview,
    ],
  );

  function handleSourceChange(value: string) {
    setSource(value);
    setSelectedIds([]);
    setReplaceEditedPreview(false);
  }

  function togglePassage(id: string, checked: boolean) {
    setSelectedIds((current) =>
      checked
        ? [...current, id]
        : current.filter((value) => value !== id),
    );
  }

  function handleApply() {
    if (apply.kind !== "ready") return;
    onApplyGoal(apply.goal);
    setSource("");
    setSelectedIds([]);
    setKeepExisting(false);
    setReplaceEditedPreview(false);
    setOpen(false);
  }

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="col-span-full mt-2 min-w-0 border-t border-foreground/10 pt-3"
    >
      <summary className="plastic-facts__link inline-flex min-h-11 max-w-full cursor-pointer items-center font-mono text-small text-foreground">
        <span aria-hidden className="mr-2 inline-block w-[1ch] shrink-0 text-center">
          {open ? "-" : "+"}
        </span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          Have a longer brief? Choose the passages to share
        </span>
      </summary>
      <div className="mt-3 flex min-w-0 flex-col gap-5">
        <p className="plastic-letter__hint">
          Paste it here. It stays in this tab; only the passages you tick enter
          your letter. Up to {EXCERPT_SOURCE_LIMIT.toLocaleString("en-US")}{" "}
          characters and {EXCERPT_PASSAGE_LIMIT} passages.
        </p>

        <div className="flex flex-col gap-2">
          <label
            htmlFor="commission-excerpt-source"
            className="font-mono text-meta uppercase tracking-[0.14em] text-foreground/70"
          >
            Your brief
          </label>
          <textarea
            id="commission-excerpt-source"
            rows={6}
            placeholder="Paste the brief. Leave out anything you cannot share."
            className="plastic-letter__input plastic-letter__input--area"
            value={source}
            onChange={(event) => handleSourceChange(event.target.value)}
          />
        </div>

        {parsed.kind === "error" ? (
          <p role="alert" className="plastic-field-error">
            {parsed.message}
          </p>
        ) : null}

        {parsed.kind === "ready" ? (
          <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
            <legend className="mb-1 w-full font-mono text-meta uppercase tracking-[0.14em] text-foreground/70">
              Passages to include ({selectedIds.length} of{" "}
              {parsed.passages.length})
            </legend>
            <ul className="m-0 flex min-w-0 list-none flex-col gap-3 p-0">
              {parsed.passages.map((passage) => (
                <li key={passage.id} className="min-w-0">
                  <label className="flex min-w-0 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
                      checked={selectedIds.includes(passage.id)}
                      onChange={(event) =>
                        togglePassage(passage.id, event.target.checked)
                      }
                    />
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-mono text-meta uppercase tracking-[0.14em] text-foreground/70">
                        Passage {passage.index + 1}
                      </span>
                      <span className="whitespace-pre-wrap [overflow-wrap:anywhere] text-small leading-relaxed text-foreground">
                        {passage.text}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}

        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-mono text-meta uppercase tracking-[0.14em] text-foreground/70">
            Goal from these passages
          </span>
          <p className="m-0 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] text-small leading-relaxed text-foreground">
            {proposedGoal || "Tick a passage to build a goal."}
          </p>
        </div>

        {goal.trim() !== "" && proposedGoal ? (
          <label className="flex cursor-pointer items-start gap-3 text-small text-foreground">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
              checked={keepExisting}
              onChange={(event) => setKeepExisting(event.target.checked)}
            />
            <span>
              Keep what I already wrote in the goal and add these passages after
              it.
            </span>
          </label>
        ) : null}

        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-mono text-meta uppercase tracking-[0.14em] text-foreground/70">
            Letter with the current proof and timing
          </span>
          {apply.kind === "ready" || apply.kind === "consent" ? (
            <p className="m-0 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] text-small leading-relaxed text-foreground">
              {apply.brief.text}
            </p>
          ) : apply.kind === "over-limit" ? (
            <p role="status" className="plastic-field-error">
              That letter is over the {apply.limit.toLocaleString("en-US")}
              -character limit (your goal alone is{" "}
              {apply.goalLength.toLocaleString("en-US")}). Leave a passage out
              or shorten the goal.
            </p>
          ) : (
            <p className="plastic-letter__hint">
              Tick at least one passage to check the letter.
            </p>
          )}
        </div>

        {previewEdited &&
        (apply.kind === "consent" || apply.kind === "ready") ? (
          <label className="flex cursor-pointer items-start gap-3 text-small text-foreground">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
              checked={replaceEditedPreview}
              onChange={(event) =>
                setReplaceEditedPreview(event.target.checked)
              }
            />
            <span>
              Replace the letter preview I edited with this one.
            </span>
          </label>
        ) : null}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={apply.kind !== "ready"}
            onClick={handleApply}
            className={cn(
              "plastic-facts__link inline-flex min-h-11 cursor-pointer items-center font-mono text-small text-foreground",
              apply.kind !== "ready" && "cursor-not-allowed opacity-60",
            )}
          >
            Use these passages as my goal
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="plastic-facts__link inline-flex min-h-11 cursor-pointer items-center font-mono text-small text-foreground/75"
          >
            Cancel
          </button>
        </div>
      </div>
    </details>
  );
}
