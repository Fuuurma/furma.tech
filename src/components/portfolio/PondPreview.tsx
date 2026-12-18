"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  POND_SAMPLE_NOTES,
  assignPondNote,
  capturePondNote,
  createPondPreviewState,
  pondNoteInState,
  resetPondPreviewState,
  savePondNote,
  searchPondNotes,
  unplanPondNote,
  type PondDay,
  type PondNote,
  type PondPreviewState,
} from "@/lib/pond-preview";
import { pondNoteFilename, pondNoteToMarkdown } from "@/lib/pond-export";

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

const STATUS_CLASS = [
  "font-sans text-small leading-relaxed m-0 min-h-[1.6em] flex-1",
  "text-foreground/75",
].join(" ");

const INPUT_CLASS = [
  "mt-2 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-sans text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function notesFor(state: PondPreviewState, noteIds: readonly string[]): PondNote[] {
  return noteIds.flatMap((noteId) => {
    const note = pondNoteInState(state, noteId);
    return note === null ? [] : [note];
  });
}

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

function downloadLabel(note: PondNote): string {
  const text = note.text.trim();
  const shortened = text.length > 60 ? `${text.slice(0, 60).trimEnd()}…` : text;
  return `Download “${shortened}”`;
}

function calendarLabel(note: PondNote): string {
  const title = note.title.trim();
  const shortened = title.length > 60 ? `${title.slice(0, 60).trimEnd()}…` : title;
  return `Download “${shortened}” with the plan as pond-plan.ics`;
}

interface PondCaptureControls {
  title: string;
  text: string;
  onTitle: (value: string) => void;
  onText: (value: string) => void;
  onSave: () => void;
}

interface PondSearchControls {
  query: string;
  onChange: (value: string) => void;
}

interface PondPreviewViewProps {
  state: PondPreviewState;
  hydrated: boolean;
  feedback?: string;
  capture?: PondCaptureControls;
  search?: PondSearchControls;
  onSave: (noteId: string) => void;
  onAssign: (noteId: string, day: PondDay) => void;
  onUnplan: (noteId: string) => void;
  onDownload: (noteId: string) => void;
  onDownloadPlan?: () => void;
  onReset: () => void;
  saveButtonRefs?: { current: Record<string, HTMLButtonElement | null> };
  assignButtonRefs?: { current: Record<string, HTMLButtonElement | null> };
}

export function PondPreviewView({
  state,
  hydrated,
  feedback = "",
  capture,
  search,
  onSave,
  onAssign,
  onUnplan,
  onDownload,
  onDownloadPlan,
  onReset,
  saveButtonRefs,
  assignButtonRefs,
}: PondPreviewViewProps) {
  const query = search?.query ?? "";
  const libraryNotes = searchPondNotes(state, query);
  const hasChanges =
    state.library.length > 0 ||
    state.plan.today.length > 0 ||
    state.plan.tomorrow.length > 0;

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Two studio notes wait at capture. Once the page is ready, save either
          one without choosing a day, read the words in the library, then pull
          that same note into Today or Tomorrow. Write your own note to run the
          same loop with your words, and search the library to find one again.
          Changes in this example disappear when the page reloads.
        </p>
      </div>
      <div className="grid divide-y divide-foreground/10 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        <section aria-labelledby="pond-preview-capture" className="min-w-0 p-5 md:p-6">
          <div className="flex items-baseline gap-4">
            <span className="plastic-label text-foreground/55">01</span>
            <h3
              id="pond-preview-capture"
              className="font-sans text-body font-semibold tracking-tight"
            >
              Capture
            </h3>
          </div>
          {capture && hydrated ? (
            <form
              className="mt-5 space-y-3 border border-foreground/10 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                capture.onSave();
              }}
            >
              <p className="plastic-label m-0 text-foreground/55">Your note</p>
              <div>
                <label htmlFor="pond-capture-title" className="plastic-label block">
                  Title
                </label>
                <input
                  id="pond-capture-title"
                  type="text"
                  value={capture.title}
                  onChange={(event) => capture.onTitle(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="pond-capture-text" className="plastic-label block">
                  Text
                </label>
                <textarea
                  id="pond-capture-text"
                  rows={3}
                  value={capture.text}
                  onChange={(event) => capture.onText(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <button type="submit" className={BUTTON_CLASS}>
                Save my note
              </button>
            </form>
          ) : null}
          <div className="mt-5 space-y-4">
            {POND_SAMPLE_NOTES.map((note) => {
              const saved = state.library.includes(note.id);
              return (
                <article key={note.id} className="border border-foreground/10 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="plastic-label m-0 text-foreground/55">Studio sample</p>
                      <h4 className="font-sans text-small font-semibold tracking-tight mt-2">
                        {note.title}
                      </h4>
                    </div>
                    {hydrated && !saved ? (
                      <button
                        ref={(element) => {
                          if (saveButtonRefs) saveButtonRefs.current[note.id] = element;
                        }}
                        type="button"
                        onClick={() => onSave(note.id)}
                        aria-label={`Save “${note.title}” to the library`}
                        className={BUTTON_CLASS}
                      >
                        Save
                      </button>
                    ) : null}
                  </div>
                  <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
                    {note.text}
                  </p>
                  {saved ? (
                    <p className="plastic-label m-0 mt-3 text-foreground/60">In the library</p>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="pond-preview-library" className="min-w-0 p-5 md:p-6">
          <div className="flex items-baseline gap-4">
            <span className="plastic-label text-foreground/55">02</span>
            <h3
              id="pond-preview-library"
              className="font-sans text-body font-semibold tracking-tight"
            >
              Library
            </h3>
          </div>
          {search && hydrated ? (
            <div className="mt-5">
              <label htmlFor="pond-library-search" className="plastic-label block">
                Search the library
              </label>
              <input
                id="pond-library-search"
                type="search"
                value={search.query}
                onChange={(event) => search.onChange(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          ) : null}
          {libraryNotes.length === 0 ? (
            <p
              role="status"
              className="font-sans text-body leading-relaxed m-0 mt-5 text-foreground/70"
            >
              {state.library.length === 0
                ? "Nothing is saved yet. A saved note keeps its full text here before it has a day."
                : `No saved note matches “${query.trim()}”.`}
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {libraryNotes.map((note) => {
                const currentDay = plannedDay(state, note.id);
                const action = currentDay === null ? "Assign" : "Move";
                return (
                  <article key={note.id} className="border border-foreground/10 p-4">
                    <p className="plastic-label m-0 text-foreground/55">
                      {currentDay === null
                        ? "Saved, unplanned"
                        : `Saved for ${dayLabel(currentDay)}`}
                    </p>
                    <h4 className="font-sans text-small font-semibold tracking-tight mt-2">
                      {note.title}
                    </h4>
                    <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
                    {note.text}
                  </p>
                    {hydrated ? (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <div
                          role="group"
                          aria-label={`Choose a day for “${note.title}”`}
                          className="flex flex-wrap gap-2"
                        >
                          {DAYS.filter((day) => day.id !== currentDay).map((day) => (
                            <button
                              key={day.id}
                              ref={(element) => {
                                if (assignButtonRefs) {
                                  assignButtonRefs.current[assignKey(note.id, day.id)] = element;
                                }
                              }}
                              type="button"
                              onClick={() => onAssign(note.id, day.id)}
                              aria-label={`${action} “${note.title}” to ${day.label}`}
                              className={BUTTON_CLASS}
                            >
                              {day.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDownload(note.id)}
                          aria-label={downloadLabel(note)}
                          className={BUTTON_CLASS}
                        >
                          Download
                        </button>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="pond-preview-plan" className="min-w-0 p-5 md:p-6">
          <div className="flex items-baseline gap-4">
            <span className="plastic-label text-foreground/55">03</span>
            <h3 id="pond-preview-plan" className="font-sans text-body font-semibold tracking-tight">
              Plan
            </h3>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {DAYS.map((day) => {
              const dayNotes = notesFor(state, state.plan[day.id]);
              return (
                <section
                  key={day.id}
                  aria-labelledby={`pond-preview-${day.id}`}
                  className="min-w-0"
                >
                  <h4
                    id={`pond-preview-${day.id}`}
                    className="plastic-label m-0 text-foreground/65"
                  >
                    {day.label}
                  </h4>
                  <div className="mt-3 space-y-3">
                    {dayNotes.length === 0 ? (
                      <p className="font-mono text-meta leading-relaxed text-foreground/60 m-0">
                        No note planned.
                      </p>
                    ) : (
                      dayNotes.map((note) => (
                        <article key={note.id} className="border border-foreground/10 p-3">
                          <h5 className="font-sans text-small font-semibold tracking-tight">
                            {note.title}
                          </h5>
                          {hydrated ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => onUnplan(note.id)}
                                aria-label={`Remove “${note.title}” from ${day.label}`}
                                className={BUTTON_CLASS}
                              >
                                Remove
                              </button>
                              {onDownloadPlan ? (
                                <button
                                  type="button"
                                  onClick={onDownloadPlan}
                                  aria-label={calendarLabel(note)}
                                  className={BUTTON_CLASS}
                                >
                                  Download .ics
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p
          role="status"
          aria-live="polite"
          className={STATUS_CLASS}
        >
          {feedback}
        </p>
        {hydrated && hasChanges ? (
          <button type="button" onClick={onReset} className={BUTTON_CLASS}>
            Reset the Pond example
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function PondPreview() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [state, setState] = useState<PondPreviewState>(createPondPreviewState);
  const [feedback, setFeedback] = useState("");
  const [query, setQuery] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftText, setDraftText] = useState("");
  const saveButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const assignButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const save = (noteId: string) => {
    const note = pondNoteInState(state, noteId);
    if (note === null) return;
    const next = savePondNote(state, noteId);
    if (next === state) return;
    setState(next);
    setFeedback(`Saved “${note.title}” to the library.`);
    requestAnimationFrame(() => assignButtonRefs.current[assignKey(noteId, "today")]?.focus());
  };

  const capture = () => {
    const next = capturePondNote(state, draftTitle, draftText);
    if (next === state) {
      setFeedback("Add a title and some words to capture a note.");
      return;
    }
    const captured = next.customNotes[next.customNotes.length - 1];
    setState(next);
    setDraftTitle("");
    setDraftText("");
    setFeedback(`Captured “${captured.title}” into the library.`);
    requestAnimationFrame(() =>
      assignButtonRefs.current[assignKey(captured.id, "today")]?.focus(),
    );
  };

  const assign = (noteId: string, day: PondDay) => {
    const note = pondNoteInState(state, noteId);
    if (note === null) return;
    const wasPlanned = plannedDay(state, noteId) !== null;
    const next = assignPondNote(state, noteId, day);
    if (next === state) return;
    setState(next);
    setFeedback(
      wasPlanned
        ? `Moved “${note.title}” to ${dayLabel(day)}.`
        : `Planned “${note.title}” for ${dayLabel(day)}.`,
    );
    const nextActionDay = day === "today" ? "tomorrow" : "today";
    requestAnimationFrame(() => {
      assignButtonRefs.current[assignKey(noteId, nextActionDay)]?.focus();
    });
  };

  const unplan = (noteId: string) => {
    const note = pondNoteInState(state, noteId);
    if (note === null) return;
    const currentDay = plannedDay(state, noteId);
    const next = unplanPondNote(state, noteId);
    if (next === state || currentDay === null) return;
    setState(next);
    setFeedback(`Removed “${note.title}” from ${dayLabel(currentDay)}; it stays in the library.`);
    requestAnimationFrame(() => assignButtonRefs.current[assignKey(noteId, "today")]?.focus());
  };

  const download = (noteId: string) => {
    const note = pondNoteInState(state, noteId);
    const markdown = pondNoteToMarkdown(state, noteId);
    if (note === null || markdown === null) return;
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = pondNoteFilename(note);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setFeedback("Note downloaded.");
  };

  const downloadPlan = async () => {
    const plannedCount = state.plan.today.length + state.plan.tomorrow.length;
    if (plannedCount === 0) return;
    const [{ pondPlanToIcs }, { trackEvent }] = await Promise.all([
      import("@/lib/pond-calendar"),
      import("@/lib/track-event"),
    ]);
    const ics = pondPlanToIcs(state, new Date());
    const url = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "pond-plan.ics";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    trackEvent("pond_calendar_download", {
      product: "pond",
      notes: plannedCount,
    });
    setFeedback("Plan downloaded as pond-plan.ics.");
  };

  const reset = () => {
    setState(resetPondPreviewState());
    setQuery("");
    setDraftTitle("");
    setDraftText("");
    setFeedback("The Pond example is reset.");
    const firstNote = POND_SAMPLE_NOTES[0];
    requestAnimationFrame(() => {
      if (firstNote) saveButtonRefs.current[firstNote.id]?.focus();
    });
  };

  return (
    <PondPreviewView
      state={state}
      hydrated={hydrated}
      feedback={feedback}
      capture={{
        title: draftTitle,
        text: draftText,
        onTitle: setDraftTitle,
        onText: setDraftText,
        onSave: capture,
      }}
      search={{ query, onChange: setQuery }}
      onSave={save}
      onAssign={assign}
      onUnplan={unplan}
      onDownload={download}
      onDownloadPlan={downloadPlan}
      onReset={reset}
      saveButtonRefs={saveButtonRefs}
      assignButtonRefs={assignButtonRefs}
    />
  );
}
