"use client";

import { useState } from "react";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { buildProofSheet } from "@/lib/proof-sheet";
import { trackEvent } from "@/lib/track-event";
import "./proof-sheet.css";

export function ProofSheet() {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const sheet = buildProofSheet(selected);

  function toggle(id: string, checked: boolean) {
    setSelected((current) =>
      checked
        ? [...current, id]
        : current.filter((slug) => slug !== id),
    );
  }

  function handlePrint() {
    if (!sheet) {
      return;
    }
    trackEvent("proof_sheet_print", { count: sheet.entries.length });
    window.print();
  }

  return (
    <>
      <section
        className="proof-sheet-screen border-t border-foreground/10 bg-background"
        aria-labelledby="proof-sheet-title"
      >
        <div className="max-w-[1280px] mx-auto px-6 md:px-12 py-16 md:py-20">
          <p className="text-label uppercase tracking-wide text-foreground/70">
            Proof sheet
          </p>
          <h2
            id="proof-sheet-title"
            className="text-body mt-4 max-w-[36rem] text-foreground"
          >
            Tick the products you tried, then print one page to take with you.
          </h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HOME_PROJECTS.map((project) => (
              <label
                key={project.id}
                htmlFor={`proof-sheet-${project.id}`}
                className="flex cursor-pointer items-start gap-3 border border-foreground/15 px-4 py-3"
              >
                <input
                  id={`proof-sheet-${project.id}`}
                  type="checkbox"
                  checked={selected.includes(project.id)}
                  onChange={(event) =>
                    toggle(project.id, event.target.checked)
                  }
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-small text-foreground">
                    {project.name}
                  </span>
                  <span className="mt-1 block text-meta text-foreground/70">
                    {project.status}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={handlePrint}
            disabled={!sheet}
            className="text-small mt-8 border border-foreground px-5 py-2.5 text-foreground disabled:cursor-not-allowed disabled:border-foreground/25 disabled:text-foreground/70"
          >
            Print proof sheet
          </button>
        </div>
      </section>

      {sheet ? (
        <div className="proof-sheet-sheet" aria-hidden="true">
          <p className="proof-sheet-studio">Furma.tech</p>
          <ul className="proof-sheet-entries">
            {sheet.entries.map((entry) => (
              <li key={entry.id} className="proof-sheet-entry">
                <p className="proof-sheet-entry-name">
                  {entry.name} — {entry.status}
                </p>
                <p className="proof-sheet-entry-action">
                  Example: {entry.action}
                </p>
                <p className="proof-sheet-entry-path">{entry.path}</p>
              </li>
            ))}
          </ul>
          <p className="proof-sheet-footer">
            furma.tech · furma.tech/portfolio
          </p>
        </div>
      ) : null}
    </>
  );
}
