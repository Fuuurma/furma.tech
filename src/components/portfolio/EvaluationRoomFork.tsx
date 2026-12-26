"use client";

import { useEffect, useState } from "react";
import { HOME_PROJECTS } from "@/lib/home-projects";
import type { EvaluationRoom } from "@/lib/evaluation-room";
import { forkEvaluationRoom } from "@/lib/evaluation-room-fork";
import {
  MAX_DELAY_BUDGET_MINUTES,
  MIN_DELAY_BUDGET_MINUTES,
} from "@/lib/renfe-delay-budget";
import {
  createTryLinkCopyHandoff,
  type TryLinkClipboard,
} from "@/lib/try-link";

type CopyState = "idle" | "copied" | "manual";

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const FIELD_CLASS = [
  "mt-2 block min-h-[44px] w-full min-w-0 border border-foreground/25 bg-transparent px-3 py-2",
  "font-mono text-small text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function browserClipboard(): TryLinkClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

export function EvaluationRoomFork({ room }: { room: EvaluationRoom }) {
  const [need, setNeed] = useState(room.need);
  const [productIds, setProductIds] = useState<readonly string[]>(
    room.productIds,
  );
  const [renfeFrom, setRenfeFrom] = useState(room.renfe.from);
  const [renfeTo, setRenfeTo] = useState(room.renfe.to);
  const [budgetMinutes, setBudgetMinutes] = useState(room.renfe.budgetMinutes);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);
  const [handoff] = useState(() => createTryLinkCopyHandoff(browserClipboard));
  const [seenRoom, setSeenRoom] = useState(room);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  if (seenRoom !== room) {
    setSeenRoom(room);
    setNeed(room.need);
    setProductIds(room.productIds);
    setRenfeFrom(room.renfe.from);
    setRenfeTo(room.renfe.to);
    setBudgetMinutes(room.renfe.budgetMinutes);
    setCopyState("idle");
    setCopyPending(false);
    handoff.invalidate();
  }

  const fragment = forkEvaluationRoom(room, {
    need,
    productIds,
    renfeFrom,
    renfeTo,
    budgetMinutes,
  });
  const absoluteLink =
    fragment === null || typeof window === "undefined"
      ? ""
      : `${window.location.origin}/portfolio${fragment}`;

  function invalidateCopy() {
    handoff.invalidate();
    setCopyPending(false);
    setCopyState("idle");
  }

  function toggleProduct(id: string, checked: boolean) {
    invalidateCopy();
    setProductIds((current) => {
      const next = checked
        ? [...current, id]
        : current.filter((item) => item !== id);
      return HOME_PROJECTS.map((project) => project.id).filter((productId) =>
        next.includes(productId),
      );
    });
  }

  function handleCopy() {
    if (fragment === null || typeof window === "undefined") return;
    const link = `${window.location.origin}/portfolio${fragment}`;
    setCopyState("idle");
    const started = handoff.copy(link, (outcome) => {
      setCopyPending(false);
      setCopyState(outcome.kind === "copied" ? "copied" : "manual");
    });
    if (started) setCopyPending(true);
  }

  return (
    <section
      aria-labelledby="evaluation-room-fork-title"
      className="mt-8 border-t border-foreground/10 pt-5"
    >
      <p id="evaluation-room-fork-title" className="plastic-label m-0">
        Fork this room
      </p>
      <p className="mt-4 mb-0 max-w-[60ch] font-mono text-small leading-relaxed text-foreground/75">
        Edit the need, the ticked picks and your Renfe budget, then copy your
        own link. Every other verdict stays exactly as it arrived. The link
        holds the room in the URL itself and is not sent to Furma.
      </p>

      <div className="mt-6 max-w-[60ch]">
        <label
          htmlFor="evaluation-room-fork-need"
          className="plastic-label block"
        >
          Need
        </label>
        <textarea
          id="evaluation-room-fork-need"
          rows={3}
          value={need}
          onChange={(event) => {
            invalidateCopy();
            setNeed(event.target.value);
          }}
          className={`${FIELD_CLASS} resize-y`}
        />
      </div>

      <fieldset className="m-0 mt-6 border-0 p-0">
        <legend className="plastic-label p-0">Products</legend>
        <ul className="mt-2 grid list-none gap-x-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {HOME_PROJECTS.map((project) => (
            <li key={project.id}>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-mono text-small text-foreground">
                <input
                  type="checkbox"
                  checked={productIds.includes(project.id)}
                  onChange={(event) =>
                    toggleProduct(project.id, event.target.checked)
                  }
                  className="h-5 w-5 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                />
                <span>{project.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <label
            htmlFor="evaluation-room-fork-renfe-from"
            className="plastic-label block"
          >
            Renfe from
          </label>
          <input
            id="evaluation-room-fork-renfe-from"
            type="text"
            value={renfeFrom}
            onChange={(event) => {
              invalidateCopy();
              setRenfeFrom(event.target.value);
            }}
            className={FIELD_CLASS}
          />
        </div>
        <div className="min-w-0">
          <label
            htmlFor="evaluation-room-fork-renfe-to"
            className="plastic-label block"
          >
            Renfe to
          </label>
          <input
            id="evaluation-room-fork-renfe-to"
            type="text"
            value={renfeTo}
            onChange={(event) => {
              invalidateCopy();
              setRenfeTo(event.target.value);
            }}
            className={FIELD_CLASS}
          />
        </div>
        <div className="min-w-0">
          <label
            htmlFor="evaluation-room-fork-budget"
            className="plastic-label block"
          >
            Delay budget (minutes)
          </label>
          <input
            id="evaluation-room-fork-budget"
            type="number"
            min={MIN_DELAY_BUDGET_MINUTES}
            max={MAX_DELAY_BUDGET_MINUTES}
            step={1}
            inputMode="numeric"
            value={budgetMinutes}
            onChange={(event) => {
              invalidateCopy();
              setBudgetMinutes(Number(event.target.value));
            }}
            className={FIELD_CLASS}
          />
        </div>
      </div>

      {fragment === null ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-6 mb-0 max-w-[60ch] font-mono text-meta leading-relaxed text-foreground/60"
        >
          Could not build that link. Pick at least one product first.
        </p>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <p
            role="status"
            aria-live="polite"
            className="m-0 font-mono text-meta text-foreground/60"
          >
            {copyState === "copied" && "Fork link copied."}
            {copyState === "manual" && "Copy failed. Select the link below."}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            disabled={copyPending}
            className={BUTTON_CLASS}
          >
            {copyPending ? "Copying…" : "Copy my fork link"}
          </button>
        </div>
      )}
      {fragment !== null && copyState === "manual" ? (
        <input
          readOnly
          value={absoluteLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Select the fork link to copy it"
          className={`${FIELD_CLASS} mt-3`}
        />
      ) : null}
    </section>
  );
}
