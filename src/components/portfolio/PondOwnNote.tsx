"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  assignPondNote,
  createPondPreviewState,
  pondNoteInState,
  searchPondNotes,
  type PondDay,
  type PondNote,
  type PondPreviewState,
} from "@/lib/pond-preview";
import {
  OWN_NOTE_TEXT_LIMIT,
  buildPondEvaluationRoomHref,
  captureOwnNote,
  composeOwnNoteSummary,
  composePondVerdictParagraph,
  ownNoteCalendarFilename,
  ownNoteFilename,
  ownNoteToIcs,
  ownNoteToMarkdown,
} from "@/lib/pond-own-note";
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

const STATUS_CLASS = [
  "font-sans text-small leading-relaxed m-0 min-h-[1.6em] flex-1",
  "text-foreground/75",
].join(" ");

const ERROR_CLASS = [
  "font-sans text-small leading-relaxed m-0 mt-3",
  "text-foreground",
].join(" ");

const ERROR_ID = "pond-own-note-error";

type CopyState = "idle" | "copied" | "error" | "unavailable";

const COPY_STATUS: Record<CopyState, string> = {
  idle: "",
  copied: "Letter paragraph copied.",
  error: "Copy failed. Select the paragraph and copy it yourself.",
  unavailable: "No clipboard here. Select the paragraph and copy it yourself.",
};

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function plannedDay(state: PondPreviewState, noteId: string): PondDay | null {
  if (state.plan.today.includes(noteId)) return "today";
  if (state.plan.tomorrow.includes(noteId)) return "tomorrow";
  return null;
}

function dayLabel(day: PondDay): string {
  return day === "today" ? "Today" : "Tomorrow";
}

function assignKey(noteId: string, day: PondDay): string {
  return `${noteId}:${day}`;
}

interface PondOwnNoteCardProps {
  note: PondNote;
  day: PondDay | null;
  onAssign: (noteId: string, day: PondDay) => void;
  assignButtonRefs: { current: Record<string, HTMLButtonElement | null> };
}

function PondOwnNoteCard({
  note,
  day,
  onAssign,
  assignButtonRefs,
}: PondOwnNoteCardProps) {
  return (
    <article className="border border-foreground/10 p-4">
      <p className="plastic-label m-0 text-foreground/55">
        {day === null ? "No day yet" : `Planned for ${dayLabel(day)}`}
      </p>
      <h4 className="font-sans text-small font-semibold tracking-tight mt-2">
        {note.title}
      </h4>
      <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
        {note.text}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {DAYS.map((candidate) => {
          const current = day === candidate.id;
          return (
            <button
              key={candidate.id}
              ref={(element) => {
                assignButtonRefs.current[assignKey(note.id, candidate.id)] = element;
              }}
              type="button"
              onClick={() => onAssign(note.id, candidate.id)}
              aria-pressed={current}
              aria-label={
                current
                  ? `“${note.title}” is planned for ${candidate.label}`
                  : `Plan “${note.title}” for ${candidate.label}`
              }
              className={`${BUTTON_CLASS} ${current ? "border-foreground/60 bg-foreground/5" : ""}`}
            >
              {candidate.label}
            </button>
          );
        })}
      </div>
    </article>
  );
}

export function PondOwnNote() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [state, setState] = useState<PondPreviewState>(createPondPreviewState);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const assignButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const results = searchPondNotes(state, query);
  const activeNote = activeNoteId === null ? null : pondNoteInState(state, activeNoteId);
  const activeDay = activeNote === null ? null : plannedDay(state, activeNote.id);
  const evaluationHref =
    activeNote === null
      ? null
      : buildPondEvaluationRoomHref(activeNote.title, activeDay);

  function capture() {
    const result = captureOwnNote(state, title, text);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    const captured = result.state.customNotes[result.state.customNotes.length - 1];
    setState(result.state);
    setTitle("");
    setText("");
    setQuery("");
    setError(null);
    setActiveNoteId(captured.id);
    setCopyState("idle");
    trackEvent("byo_note_captured", { product: "pond" });
    requestAnimationFrame(() =>
      assignButtonRefs.current[assignKey(captured.id, "today")]?.focus(),
    );
  }

  function assign(noteId: string, day: PondDay) {
    const note = pondNoteInState(state, noteId);
    if (note === null) return;
    const next = assignPondNote(state, noteId, day);
    if (next === state) return;
    setState(next);
    setActiveNoteId(noteId);
    setCopyState("idle");
  }

  function downloadOwnNote() {
    if (activeNote === null) return;
    const markdown = ownNoteToMarkdown(state, activeNote.id);
    if (markdown === null) return;
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = ownNoteFilename(activeNote);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    trackEvent("pond_own_note_download", { product: "pond" });
  }

  function downloadOwnCalendar() {
    if (activeNote === null || activeDay === null) return;
    const ics = ownNoteToIcs(state, activeNote.id, new Date());
    if (ics === null) return;
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = ownNoteCalendarFilename(activeNote.id, activeDay);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    trackEvent("pond_own_calendar_download", { product: "pond" });
  }

  async function copyLetterParagraph() {
    if (activeNote === null) return;
    const paragraph = composePondVerdictParagraph(activeNote.title, activeDay);
    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (clipboard === undefined || typeof clipboard.writeText !== "function") {
      setCopyState("unavailable");
      return;
    }
    try {
      await clipboard.writeText(paragraph);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Your own note</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          The same loop with your words: write a title and a note, capture it
          into the library, search for it again, then give it Today or
          Tomorrow. Your note stays on this page only — nothing is uploaded,
          stored or remembered after the page reloads.
        </p>
      </div>
      <div className="grid divide-y divide-foreground/10 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <section
          aria-labelledby="pond-own-note-capture"
          className="min-w-0 p-5 md:p-6"
        >
          <h3
            id="pond-own-note-capture"
            className="font-sans text-body font-semibold tracking-tight"
          >
            Write it down
          </h3>
          {hydrated ? (
            <form
              className="mt-5 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                capture();
              }}
            >
              <div>
                <label htmlFor="pond-own-note-title" className="plastic-label block">
                  Title
                </label>
                <input
                  id="pond-own-note-title"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    setError(null);
                  }}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="pond-own-note-text" className="plastic-label block">
                  Note
                </label>
                <textarea
                  id="pond-own-note-text"
                  rows={4}
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value);
                    setError(null);
                  }}
                  className={INPUT_CLASS}
                />
                <p className="m-0 mt-1 font-mono text-meta text-foreground/50">
                  {text.trim().length} / {OWN_NOTE_TEXT_LIMIT}
                </p>
              </div>
              <button
                type="submit"
                className={BUTTON_CLASS}
                aria-describedby={error === null ? undefined : ERROR_ID}
              >
                Capture note
              </button>
              {error === null ? null : (
                <p id={ERROR_ID} role="alert" className={ERROR_CLASS}>
                  {error}
                </p>
              )}
            </form>
          ) : null}
        </section>

        <section
          aria-labelledby="pond-own-note-library"
          className="min-w-0 p-5 md:p-6"
        >
          <h3
            id="pond-own-note-library"
            className="font-sans text-body font-semibold tracking-tight"
          >
            Find it, give it a day
          </h3>
          {hydrated ? (
            <div className="mt-5">
              <label htmlFor="pond-own-note-search" className="plastic-label block">
                Search your notes
              </label>
              <input
                id="pond-own-note-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          ) : null}
          {results.length === 0 ? (
            <p
              role="status"
              className="font-sans text-body leading-relaxed m-0 mt-5 text-foreground/70"
            >
              {state.library.length === 0
                ? "Nothing captured yet. Your first note lands here, ready for a day."
                : `No note matches “${query.trim()}”.`}
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {results.map((note) => (
                <PondOwnNoteCard
                  key={note.id}
                  note={note}
                  day={plannedDay(state, note.id)}
                  onAssign={assign}
                  assignButtonRefs={assignButtonRefs}
                />
              ))}
            </div>
          )}
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p role="status" aria-live="polite" className={STATUS_CLASS}>
          {activeNote === null ? "" : composeOwnNoteSummary(activeNote, activeDay)}
        </p>
        {activeNote !== null ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={downloadOwnNote}
              aria-label={`Download “${activeNote.title}” as Markdown`}
              className={BUTTON_CLASS}
            >
              Download note (.md)
            </button>
            {activeDay !== null ? (
              <button
                type="button"
                onClick={downloadOwnCalendar}
                aria-label={`Add “${activeNote.title}” planned for ${dayLabel(activeDay)} to calendar`}
                className={BUTTON_CLASS}
              >
                Add to calendar (.ics)
              </button>
            ) : null}
            <button
              type="button"
              onClick={copyLetterParagraph}
              aria-label={`Copy the letter paragraph for “${activeNote.title}”`}
              className={BUTTON_CLASS}
            >
              Copy letter paragraph
            </button>
            {evaluationHref === null ? null : (
              <a href={evaluationHref} className={BUTTON_CLASS}>
                Open the evaluation room
              </a>
            )}
          </div>
        ) : null}
        {copyState === "idle" ? null : (
          <p role="status" aria-live="polite" className={STATUS_CLASS}>
            {COPY_STATUS[copyState]}
          </p>
        )}
        {evaluationHref === null ? null : (
          <p className="m-0 font-sans text-small leading-relaxed text-foreground/60">
            The room opens on /portfolio and stores nothing server-side.
          </p>
        )}
      </div>
    </div>
  );
}
