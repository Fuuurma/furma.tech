"use client";

import { useState, useSyncExternalStore } from "react";
import {
  assignPondNote,
  createPondPreviewState,
  type PondDay,
  type PondNote,
  type PondPreviewState,
} from "@/lib/pond-preview";
import { captureOwnNote, composeOwnNoteSummary } from "@/lib/pond-own-note";
import { pondNoteFilename, pondNoteToMarkdown } from "@/lib/pond-export";
import { pondNoteToIcsEvent } from "@/lib/pond-calendar";
import {
  IMPORT_TEXT_LIMIT,
  parsePondNoteImport,
  type PondImportReason,
} from "@/lib/pond-import";
import { trackEvent } from "@/lib/track-event";

const DAYS: readonly { id: PondDay; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
];

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const INPUT_CLASS = [
  "mt-2 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-sans text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const FILE_CLASS = [
  "mt-2 block w-full cursor-pointer border border-foreground/25 bg-background px-3 py-2",
  "font-sans text-small text-foreground",
  "file:mr-3 file:cursor-pointer file:border-0 file:bg-foreground file:px-3 file:py-2",
  "file:font-mono file:text-label file:uppercase file:tracking-[0.14em] file:text-background",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const STATUS_CLASS = [
  "m-0 min-h-[1.6em] flex-1 font-sans text-small leading-relaxed",
  "text-foreground/75",
].join(" ");

const QUIET_CLASS = [
  "m-0 mt-5 font-sans text-body leading-relaxed text-foreground/70",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function dayLabel(day: PondDay): string {
  return day === "today" ? "Today" : "Tomorrow";
}

function importErrorCopy(reason: PondImportReason): string {
  if (reason === "empty") {
    return "That file or paste is empty. Nothing was saved or sent anywhere.";
  }
  if (reason === "too-large") {
    return `That note is over ${IMPORT_TEXT_LIMIT} characters. Nothing was saved or sent anywhere.`;
  }
  return "That looks like a binary file, not text or Markdown. Nothing was saved or sent anywhere.";
}

export function PondNoteImport() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [state, setState] = useState<PondPreviewState>(createPondPreviewState);
  const [note, setNote] = useState<PondNote | null>(null);
  const [day, setDay] = useState<PondDay | null>(null);
  const [pasted, setPasted] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);

  function ingest(raw: string): boolean {
    const parsed = parsePondNoteImport(raw);
    if (!parsed.ok) {
      setNote(null);
      setDay(null);
      setStatus("");
      setError(importErrorCopy(parsed.reason));
      return false;
    }
    const captured = captureOwnNote(state, parsed.title, parsed.body);
    if (captured.error !== null) {
      setNote(null);
      setDay(null);
      setStatus("");
      setError(`${captured.error} Nothing was saved or sent anywhere.`);
      return false;
    }
    const imported = captured.state.customNotes[captured.state.customNotes.length - 1];
    setState(captured.state);
    setNote(imported);
    setDay(null);
    setError(null);
    setStatus(
      `Imported “${imported.title}”. Give it Today or Tomorrow, then take it with you.`,
    );
    trackEvent("byo_note_captured", { product: "pond", kind: "import" });
    return true;
  }

  function readFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        ingest(reader.result);
      }
    };
    reader.onerror = () => {
      setError("That file could not be read. Nothing was saved or sent anywhere.");
    };
    reader.readAsText(file);
  }

  function chooseDay(candidate: PondDay) {
    if (note === null) return;
    const next = assignPondNote(state, note.id, candidate);
    if (next === state) return;
    setState(next);
    setDay(candidate);
    setStatus(composeOwnNoteSummary(note, candidate));
  }

  function saveFile(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function downloadNote() {
    if (note === null) return;
    const markdown = pondNoteToMarkdown(state, note.id);
    if (markdown === null) return;
    saveFile(new Blob([markdown], { type: "text/markdown" }), pondNoteFilename(note));
    trackEvent("pond_import_note_download", { product: "pond" });
  }

  function downloadCalendar() {
    if (note === null || day === null) return;
    const event = pondNoteToIcsEvent(note, day, new Date());
    if (event === null) return;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Furma.tech//Pond import//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      event,
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    const filename = `${pondNoteFilename(note).replace(/\.md$/, "")}-${day}.ics`;
    saveFile(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
      filename,
    );
    trackEvent("pond_import_calendar_download", { product: "pond" });
  }

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Bring your own note</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          A .txt or Markdown file, or pasted text, becomes one Pond note here.
          Nothing is uploaded, stored or remembered after the page reloads.
        </p>
      </div>
      <div className="grid divide-y divide-foreground/10 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <section aria-labelledby="pond-import-source" className="min-w-0 p-5 md:p-6">
          <h3
            id="pond-import-source"
            className="font-sans text-body font-semibold tracking-tight"
          >
            Open the file
          </h3>
          {hydrated ? (
            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="pond-import-file" className="plastic-label block">
                  Text or Markdown file
                </label>
                <input
                  id="pond-import-file"
                  type="file"
                  accept=".txt,.md,text/plain,text/markdown"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file === undefined) return;
                    readFile(file);
                  }}
                  className={FILE_CLASS}
                />
              </div>
              <div>
                <label htmlFor="pond-import-paste" className="plastic-label block">
                  Or paste the text
                </label>
                <textarea
                  id="pond-import-paste"
                  rows={5}
                  value={pasted}
                  onChange={(event) => {
                    setPasted(event.target.value);
                    setError(null);
                  }}
                  className={INPUT_CLASS}
                />
                <p className="m-0 mt-1 font-mono text-meta text-foreground/50">
                  {pasted.length} / {IMPORT_TEXT_LIMIT}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (ingest(pasted)) setPasted("");
                  }}
                  className={`${BUTTON_CLASS} mt-3`}
                >
                  Import pasted text
                </button>
              </div>
            </div>
          ) : null}
        </section>
        <section aria-labelledby="pond-import-note" className="min-w-0 p-5 md:p-6">
          <h3
            id="pond-import-note"
            className="font-sans text-body font-semibold tracking-tight"
          >
            Your imported note
          </h3>
          {note === null ? (
            <p className={QUIET_CLASS}>
              Nothing imported yet. A file or a paste lands here as one note,
              ready for a day.
            </p>
          ) : (
            <article className="mt-5 border border-foreground/10 p-4">
              <p className="plastic-label m-0 text-foreground/55">
                {day === null ? "No day yet" : `Planned for ${dayLabel(day)}`}
              </p>
              <h4 className="mt-2 font-sans text-small font-semibold tracking-tight">
                {note.title}
              </h4>
              <p className="m-0 mt-3 font-sans text-body leading-relaxed text-foreground/75">
                {note.text}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {DAYS.map((candidate) => {
                  const current = day === candidate.id;
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => chooseDay(candidate.id)}
                      aria-pressed={current}
                      aria-label={
                        current
                          ? `“${note.title}” is planned for ${candidate.label}`
                          : `Plan “${note.title}” for ${candidate.label}`
                      }
                      className={[
                        BUTTON_CLASS,
                        current ? "border-foreground/60 bg-foreground/5" : "",
                      ].join(" ")}
                    >
                      {candidate.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={downloadNote}
                  aria-label={`Download “${note.title}” as Markdown`}
                  className={BUTTON_CLASS}
                >
                  Download note (.md)
                </button>
                {day === null ? null : (
                  <button
                    type="button"
                    onClick={downloadCalendar}
                    aria-label={`Add “${note.title}” planned for ${dayLabel(day)} to calendar`}
                    className={BUTTON_CLASS}
                  >
                    Add to calendar (.ics)
                  </button>
                )}
              </div>
            </article>
          )}
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p role="status" aria-live="polite" className={STATUS_CLASS}>
          {error ?? status}
        </p>
      </div>
    </div>
  );
}
