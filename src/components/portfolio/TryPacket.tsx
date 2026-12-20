"use client";

import { useEffect, useRef, useState } from "react";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { trackEvent } from "@/lib/track-event";
import { buildProofSheet, buildTryPacket } from "@/lib/try-packet";

const SHORTLIST_STORAGE_KEY = "furma-portfolio-shortlist";
const SHORTLIST_CHANGE_EVENT = "furma:portfolio-shortlist-change";
const SHORTLIST_HASH_PREFIX = "#shortlist=";
const SHORTLIST_MAX_PAYLOAD = 256;

const SHORTLIST_HOME_IDS = new Set(
  HOME_PROJECTS.map((project) => project.id),
);

function normalizeShortlistIds(ids: readonly unknown[]): string[] {
  const wanted = new Set<string>();
  for (const id of ids) {
    if (typeof id === "string" && SHORTLIST_HOME_IDS.has(id)) wanted.add(id);
  }
  return HOME_PROJECTS.map((project) => project.id).filter((id) =>
    wanted.has(id),
  );
}

function decodeShortlistHashIds(hash: string): string[] | null {
  if (typeof hash !== "string") return null;
  const hashAt = hash.indexOf("#");
  if (hashAt < 0) return null;
  const fragment = hash.slice(hashAt);
  if (!fragment.startsWith(SHORTLIST_HASH_PREFIX)) return null;
  const payload = fragment.slice(SHORTLIST_HASH_PREFIX.length);
  if (!payload || payload.length > SHORTLIST_MAX_PAYLOAD) return null;
  let parts: string[];
  try {
    parts = payload.split(",").map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
  const ids = normalizeShortlistIds(parts);
  return ids.length === 0 ? null : ids;
}

function readStoredShortlist(): string[] {
  try {
    const raw = window.localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (typeof raw !== "string" || raw.length === 0) return [];
    const parsed: unknown = JSON.parse(raw);
    if (
      !Array.isArray(parsed) ||
      !parsed.every((item) => typeof item === "string")
    ) {
      return [];
    }
    return normalizeShortlistIds(parsed);
  } catch {
    return [];
  }
}

function persistShortlist(ids: readonly string[]): void {
  const normalized = normalizeShortlistIds(ids);
  try {
    if (normalized.length === 0) {
      window.localStorage.removeItem(SHORTLIST_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
  }
  try {
    window.dispatchEvent(
      new CustomEvent(SHORTLIST_CHANGE_EVENT, { detail: normalized }),
    );
  } catch {
  }
}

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
  const [sharedIds, setSharedIds] = useState<readonly string[] | null>(null);
  const initialWriteSkipped = useRef(true);
  const entries = buildProofSheet(selected);

  useEffect(() => {
    const restore = () => {
      const fromHash = decodeShortlistHashIds(window.location.hash);
      const ids = fromHash ?? readStoredShortlist();
      persistShortlist(ids);
      if (fromHash) setSharedIds(ids);
      if (ids.length > 0) setSelected(ids);
    };
    restore();
  }, []);

  useEffect(() => {
    if (initialWriteSkipped.current) {
      initialWriteSkipped.current = false;
      return;
    }
    persistShortlist(selected);
  }, [selected]);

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
      {sharedIds === null ? null : (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border border-foreground/20 px-3 py-2"
        >
          <p className="m-0 font-mono text-meta text-foreground/75">
            A colleague shared this shortlist —{" "}
            {HOME_PROJECTS.filter((project) => sharedIds.includes(project.id))
              .map((project) => project.name)
              .join(", ")}
            .
          </p>
          <button
            type="button"
            onClick={() => setSharedIds(null)}
            className="inline-flex min-h-[44px] cursor-pointer items-center font-mono text-meta uppercase tracking-[0.14em] text-foreground/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Dismiss
          </button>
        </div>
      )}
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
