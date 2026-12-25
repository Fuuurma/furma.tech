"use client";

import { useEffect, useRef, useState } from "react";
import {
  COMPARE_CONTACT_HREF,
  COMPARE_LIMIT,
  PRODUCT_COMPARE_ROWS,
  selectedCompareRows,
  toggleCompareSelection,
  type ProductCompareRow,
} from "@/lib/product-compare";
import type {
  TryLinkClipboard,
  TryLinkCopyHandoff,
} from "@/lib/try-link";

type CompareLinkModule = typeof import("@/lib/product-compare-link");
type CopyState = "idle" | "copied" | "manual";

const COPY_BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.12em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const FIELD_CLASS = [
  "min-h-[44px] min-w-0 border border-foreground/25 bg-transparent px-3 py-2",
  "font-mono text-small text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function browserClipboard(): TryLinkClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

const HEAD_CLASS =
  "border-t border-foreground/10 py-3 pr-4 text-left align-top font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

const NAME_CLASS =
  "border-t border-foreground/10 px-3 py-3 text-left align-top font-sans text-small font-medium leading-snug text-foreground";

const CELL_CLASS =
  "border-t border-foreground/10 px-3 py-3 align-top text-small leading-snug text-foreground/75";

const DOOR_CLASS =
  "inline-flex min-h-[44px] items-center gap-1 font-mono text-meta uppercase tracking-[0.12em] text-foreground underline underline-offset-4 transition-colors hover:text-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const QUIET_CLASS =
  "font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

const ATTRIBUTE_CLASS =
  "border-t border-foreground/10 py-3 pr-4 text-left align-top font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

export function CompareTable({
  rows,
}: {
  rows: readonly ProductCompareRow[];
}) {
  if (rows.length === 0) return null;

  const width = rows.length > 1 ? "min-w-[32rem]" : "min-w-0";

  return (
    <div className="mt-8 overflow-x-auto">
      <table className={`w-full ${width} border-collapse text-left`}>
        <caption className="sr-only">Selected products side by side</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CLASS}>
              <span className="sr-only">Attribute</span>
            </th>
            {rows.map((row) => (
              <th key={row.id} scope="col" className={NAME_CLASS}>
                {row.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Status
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                {row.status}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Example
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                {row.exampleHref ? (
                  <a href={row.exampleHref} className={DOOR_CLASS}>
                    Try the example <span aria-hidden="true">→</span>
                  </a>
                ) : (
                  <span className={QUIET_CLASS}>No example yet</span>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Live beta
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                {row.liveHref ? (
                  <a
                    href={row.liveHref}
                    target="_blank"
                    rel="noreferrer"
                    className={DOOR_CLASS}
                  >
                    Open the beta <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <span className={QUIET_CLASS}>Not live yet</span>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Case page
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                <a href={row.caseHref} className={DOOR_CLASS}>
                  Read the case <span aria-hidden="true">→</span>
                </a>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Start something
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                <a href={COMPARE_CONTACT_HREF} className={DOOR_CLASS}>
                  Contact <span aria-hidden="true">→</span>
                </a>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function ProductCompare() {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [refused, setRefused] = useState(false);
  const [compareLink, setCompareLink] = useState<CompareLinkModule | null>(
    null,
  );
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);
  const handoffRef = useRef<TryLinkCopyHandoff | null>(null);
  const rows = selectedCompareRows(selected);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      import("@/lib/product-compare-link"),
      import("@/lib/try-link"),
    ])
      .then(([linkModule, tryLinkModule]) => {
        if (cancelled) return;
        setCompareLink(linkModule);
        handoffRef.current =
          tryLinkModule.createTryLinkCopyHandoff(browserClipboard);
        const decoded = linkModule.decodeCompareHash(window.location.hash);
        if (decoded) setSelected(decoded);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(
    () => () => {
      handoffRef.current?.invalidate();
    },
    [],
  );

  function toggle(id: string) {
    handoffRef.current?.invalidate();
    setCopyState("idle");
    setCopyPending(false);
    const next = toggleCompareSelection(selected, id);
    setSelected(next.selected);
    setRefused(next.refused);
  }

  const letterHref = compareLink
    ? compareLink.compareLetterHref(selected)
    : null;
  const singleRow = rows.length === 1 ? rows[0] : undefined;
  const letterLabel = singleRow
    ? `Write about ${singleRow.name}`
    : `Write about these ${selected.length} products`;
  const compareHash = compareLink
    ? compareLink.encodeCompareHash(selected)
    : null;
  const absoluteLink =
    compareHash === null || typeof window === "undefined"
      ? ""
      : `${window.location.origin}/portfolio${compareHash}`;

  function handleCopy() {
    const handoff = handoffRef.current;
    if (!handoff || compareHash === null || typeof window === "undefined") {
      return;
    }
    const absolute = `${window.location.origin}/portfolio${compareHash}`;
    setCopyState("idle");
    const started = handoff.copy(absolute, (outcome) => {
      setCopyPending(false);
      setCopyState(outcome.kind === "copied" ? "copied" : "manual");
    });
    if (started) setCopyPending(true);
  }

  return (
    <section
      aria-labelledby="product-compare-title"
      className="bg-background px-6 py-12 text-foreground md:px-12 md:py-16"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="product-compare-title" className="plastic-label m-0">
          Compare products
        </h2>
        <p className="m-0 font-mono text-label text-foreground/70">
          Choose up to three products.
        </p>
      </div>

      <ul className="m-0 mt-5 grid list-none grid-cols-1 gap-0 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {PRODUCT_COMPARE_ROWS.map((row) => {
          const checked = selected.includes(row.id);
          return (
            <li key={row.id} className="border-t border-foreground/10">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-3 pr-4">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(row.id)}
                  className="h-4 w-4 shrink-0 accent-foreground"
                />
                <span className="font-sans text-small text-foreground">
                  {row.name}
                </span>
                <span className="ml-auto font-mono text-label uppercase tracking-[0.12em] text-foreground/70">
                  {row.status}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <p
        role="status"
        aria-live="polite"
        className={`m-0 mt-3 min-h-[1.5em] font-mono text-meta ${
          refused ? "text-foreground" : "text-foreground/70"
        }`}
      >
        {refused
          ? "Pick up to three"
          : `${selected.length} of ${COMPARE_LIMIT} selected`}
      </p>

      {selected.length > 0 ? (
        <div className="mt-5 border-t border-foreground/10 pt-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={copyPending}
              className={COPY_BUTTON_CLASS}
            >
              Copy comparison link
            </button>
            {letterHref ? (
              <a href={letterHref} className={DOOR_CLASS}>
                {letterLabel} <span aria-hidden="true">→</span>
              </a>
            ) : null}
            <p
              role="status"
              aria-live="polite"
              className="m-0 font-mono text-meta text-foreground/70"
            >
              {copyState === "copied" && "Comparison link copied."}
              {copyState === "manual" &&
                "Copy failed. Select the link below."}
            </p>
          </div>
          {copyState === "manual" ? (
            <input
              readOnly
              value={absoluteLink}
              onFocus={(event) => event.currentTarget.select()}
              aria-label="Copy the comparison link from here"
              className={`${FIELD_CLASS} mt-3 w-full`}
            />
          ) : null}
        </div>
      ) : null}

      <CompareTable rows={rows} />
    </section>
  );
}
