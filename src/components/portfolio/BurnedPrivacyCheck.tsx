"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  BURNED_USAGE_ROWS,
  buildBurnedPayload,
  formatBurnedPayload,
} from "@/lib/burned-privacy-check";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const LABEL_CLASS = "plastic-label m-0 text-foreground/65";
const INPUT_CLASS =
  "mt-1 h-4 w-4 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed";

export function BurnedPrivacyCheck() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(
    BURNED_USAGE_ROWS.map((row) => row.id),
  );
  const selectedRows = useMemo(
    () => BURNED_USAGE_ROWS.filter((row) => selectedIds.includes(row.id)),
    [selectedIds],
  );
  const payload = buildBurnedPayload(selectedRows);

  function toggle(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selected) => selected !== id)
        : [...current, id],
    );
  }

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Local, illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Toggle the sample rows and inspect the payload. It carries aggregate
          tokens and cost by harness, subscription and model; prompt text,
          paths, repository names and keys are not part of it.
        </p>
      </div>
      <div className="grid gap-6 p-5 md:p-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LABEL_CLASS}>Usage rows</legend>
          <div className="mt-4 divide-y divide-foreground/10 border-t border-foreground/10">
            {BURNED_USAGE_ROWS.map((row) => (
              <label
                key={row.id}
                className="flex min-h-[44px] cursor-pointer items-start gap-3 py-3 font-mono text-meta leading-relaxed text-foreground/80"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(row.id)}
                  disabled={!hydrated}
                  onChange={() => toggle(row.id)}
                  className={INPUT_CLASS}
                />
                <span>
                  <span className="block text-foreground">{row.harness}</span>
                  <span className="block text-foreground/60">
                    {row.subscription} · {row.model}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="min-w-0">
          <p role="status" aria-live="polite" className={LABEL_CLASS}>
            {selectedRows.length === 0
              ? "No rows selected — the aggregate is empty."
              : `${selectedRows.length} row${selectedRows.length === 1 ? "" : "s"} in the aggregate.`}
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-4 border-y border-foreground/10 py-4">
            <div>
              <dt className="plastic-label m-0 text-foreground/55">Input</dt>
              <dd className="m-0 mt-1 font-sans text-body font-medium">{payload.totals.inputTokens}</dd>
            </div>
            <div>
              <dt className="plastic-label m-0 text-foreground/55">Output</dt>
              <dd className="m-0 mt-1 font-sans text-body font-medium">{payload.totals.outputTokens}</dd>
            </div>
            <div>
              <dt className="plastic-label m-0 text-foreground/55">Cost</dt>
              <dd className="m-0 mt-1 font-sans text-body font-medium">${payload.totals.costUsd.toFixed(2)}</dd>
            </div>
          </dl>
          <pre className="mt-4 max-h-72 overflow-auto border border-foreground/10 bg-foreground/[0.02] p-4 font-mono text-meta leading-relaxed text-foreground/75">
            {formatBurnedPayload(payload)}
          </pre>
        </div>
      </div>
    </div>
  );
}
