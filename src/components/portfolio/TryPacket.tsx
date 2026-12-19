"use client";

import { useState } from "react";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { trackEvent } from "@/lib/track-event";
import { buildProofSheet, buildTryPacket } from "@/lib/try-packet";

interface TryProofSheetProps {
  entries: ReturnType<typeof buildProofSheet>;
}

export function TryProofSheet({ entries }: TryProofSheetProps) {
  if (entries.length === 0) return null;
  return (
    <div className="try-proof-sheet" aria-hidden="true">
      <p className="try-proof-sheet__kicker">Furma.tech — proof sheet</p>
      <p className="try-proof-sheet__title">
        {entries.length === 1 ? "One product" : `${entries.length} products`},{" "}
        one page.
      </p>
      <p className="try-proof-sheet__lede">
        The shortlist ticked on furma.tech/portfolio, kept to a single sheet.
      </p>
      <ol className="try-proof-sheet__entries">
        {entries.map((entry, index) => (
          <li key={entry.id} className="try-proof-sheet__entry">
            <p className="try-proof-sheet__name">
              {index + 1}. {entry.name}
              <span className="try-proof-sheet__status">
                {" — "}
                {entry.status}
              </span>
            </p>
            {entry.exampleAction ? (
              <p className="try-proof-sheet__line">
                Try the example: {entry.exampleAction}
              </p>
            ) : null}
            <p className="try-proof-sheet__url">{entry.caseUrl}</p>
          </li>
        ))}
      </ol>
      <p className="try-proof-sheet__footer">furma.tech/portfolio</p>
    </div>
  );
}

export function TryPacket() {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const entries = buildProofSheet(selected);

  const toggle = (id: string) => {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id],
    );
  };

  const download = () => {
    const blob = new Blob([buildTryPacket(selected)], {
      type: "text/markdown",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "try-packet.md";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    trackEvent("try_packet_download", { count: selected.length });
  };

  const printProofSheet = () => {
    if (entries.length === 0) return;
    try {
      trackEvent("proof_sheet_print", {
        count: entries.length,
        ids: entries.map((entry) => entry.id),
      });
    } catch {
    }
    window.print();
  };

  return (
    <section
      aria-labelledby="try-packet-title"
      className="try-packet relative z-[2] border-t border-foreground/10 bg-background px-6 py-5 md:px-12 md:py-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p id="try-packet-title" className="plastic-label m-0">
          Try packet
        </p>
        <p className="m-0 font-mono text-label text-foreground/70">
          Tick products, download one Markdown file.
        </p>
      </div>
      <ul className="m-0 mt-3 flex list-none flex-col p-0">
        {HOME_PROJECTS.map((project) => (
          <li
            key={project.id}
            className="border-t border-foreground/10 first:border-t-0 last:border-b"
          >
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-3 font-mono text-small leading-snug text-foreground/75 transition-colors hover:text-foreground">
              <input
                type="checkbox"
                checked={selected.includes(project.id)}
                onChange={() => toggle(project.id)}
                className="size-4 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              />
              <span className="min-w-0">
                {project.name}
                <span className="text-foreground/50">
                  {" — "}
                  {project.status}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          onClick={download}
          disabled={selected.length === 0}
          className="plastic-cta disabled:cursor-not-allowed disabled:opacity-40"
        >
          Download try-packet.md
        </button>
        <button
          type="button"
          onClick={printProofSheet}
          disabled={selected.length === 0}
          className="plastic-cta disabled:cursor-not-allowed disabled:opacity-40"
        >
          Print proof sheet
        </button>
        <p className="m-0 font-mono text-meta text-foreground/60">
          {selected.length === 0
            ? "Nothing ticked yet."
            : `${selected.length} ${selected.length === 1 ? "product" : "products"} ticked.`}
        </p>
      </div>
      <TryProofSheet entries={entries} />
    </section>
  );
}
