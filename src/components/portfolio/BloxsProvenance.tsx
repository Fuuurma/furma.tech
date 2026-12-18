"use client";

import { useState, useSyncExternalStore } from "react";
import {
  BLOXS_PROVENANCE_SAMPLES,
  BLOXS_SAMPLE_DISCLAIMER,
  bloxsProvenanceById,
  type BloxsProvenanceRecord,
} from "@/lib/bloxs-provenance";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "aria-pressed:border-foreground aria-pressed:bg-foreground/10 aria-pressed:font-semibold",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const FIELD_LABELS: readonly {
  key: keyof Omit<BloxsProvenanceRecord, "id">;
  label: string;
}[] = [
  { key: "piece", label: "Piece" },
  { key: "source", label: "Named source" },
  { key: "licence", label: "Licence" },
  { key: "mechanics", label: "Mechanics studied" },
  { key: "notTaken", label: "Deliberately not taken" },
  { key: "rebuilt", label: "Rebuilt note" },
];

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

interface BloxsProvenanceViewProps {
  selectedId: string;
  hydrated: boolean;
  onSelect: (id: string) => void;
}

export function BloxsProvenanceView({
  selectedId,
  hydrated,
  onSelect,
}: BloxsProvenanceViewProps) {
  const selected =
    bloxsProvenanceById(selectedId) ?? BLOXS_PROVENANCE_SAMPLES[0];

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          {BLOXS_SAMPLE_DISCLAIMER} Pick a piece to read the record that
          travels with it. Nothing here is saved.
        </p>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:divide-x lg:divide-foreground/10">
        <div className="min-w-0 border-b border-foreground/10 p-5 md:p-6 lg:border-b-0">
          <p className="plastic-label m-0 text-foreground/55">Sample pieces</p>
          <div
            role="group"
            aria-label="Sample pieces"
            className="mt-4 flex min-h-[44px] flex-wrap gap-2 lg:flex-col lg:items-start"
          >
            {hydrated
              ? BLOXS_PROVENANCE_SAMPLES.map((record) => (
                  <button
                    key={record.id}
                    type="button"
                    aria-pressed={record.id === selected.id}
                    onClick={() => onSelect(record.id)}
                    className={BUTTON_CLASS}
                  >
                    {record.piece}
                  </button>
                ))
              : null}
          </div>
        </div>
        <div className="min-w-0 p-5 md:p-6">
          <p
            role="status"
            aria-live="polite"
            className="plastic-label m-0 text-foreground/65"
          >
            Showing the record for “{selected.piece}”.
          </p>
          <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
            {FIELD_LABELS.map((field) => (
              <div key={field.key} className="contents">
                <dt className="plastic-label m-0 text-foreground/55">
                  {field.label}
                </dt>
                <dd className="m-0 font-sans text-body leading-relaxed text-foreground/80">
                  {selected[field.key]}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

export function BloxsProvenance() {
  const hydrated = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const [selectedId, setSelectedId] = useState(
    BLOXS_PROVENANCE_SAMPLES[0]?.id ?? "",
  );

  return (
    <BloxsProvenanceView
      selectedId={selectedId}
      hydrated={hydrated}
      onSelect={setSelectedId}
    />
  );
}
