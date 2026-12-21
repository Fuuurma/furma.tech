"use client";

import { useState, useSyncExternalStore } from "react";
import {
  WEEK_DAY_COUNT,
  buildWeekPlanIcs,
  groupItemsByDay,
  moveWeekPlanItem,
  parseNoteLines,
  removeWeekPlanItem,
  type WeekPlanItem,
} from "@/lib/pond-week-plan";

const DAY_OPTIONS: readonly { offset: number; label: string }[] = [
  { offset: 0, label: "Today" },
  { offset: 1, label: "Tomorrow" },
  { offset: 2, label: "Day +2" },
  { offset: 3, label: "Day +3" },
  { offset: 4, label: "Day +4" },
  { offset: 5, label: "Day +5" },
  { offset: 6, label: "Day +6" },
];

const SAMPLE_LINES = [
  "Re-read the notes captured this week",
  "Draft the Friday summary",
  "Book the quiet reading hour",
].join("\n");

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const DOWNLOAD_BUTTON_CLASS = [
  BUTTON_CLASS,
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const INPUT_CLASS = [
  "mt-2 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-sans text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const SELECT_CLASS = [
  "border border-foreground/25 bg-background px-2 py-1.5",
  "font-sans text-small text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const STATUS_CLASS = [
  "font-sans text-small leading-relaxed m-0 min-h-[1.6em] flex-1",
  "text-foreground/75",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function dayLabel(dayOffset: number): string {
  return DAY_OPTIONS[dayOffset]?.label ?? `Day +${dayOffset}`;
}

export function PondWeekPlan() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [draft, setDraft] = useState(SAMPLE_LINES);
  const [items, setItems] = useState<WeekPlanItem[]>([]);
  const [status, setStatus] = useState("");
  const days = groupItemsByDay(items);

  function load() {
    const parsed = parseNoteLines(draft);
    setItems(parsed);
    setStatus(
      parsed.length === 0
        ? "No lines to load — the list is empty."
        : `Loaded ${parsed.length} ${parsed.length === 1 ? "line" : "lines"} into the week.`,
    );
  }

  function move(id: string, dayOffset: number) {
    setItems((current) => moveWeekPlanItem(current, id, dayOffset));
    setStatus(`Moved a note to ${dayLabel(dayOffset)}.`);
  }

  function remove(id: string) {
    setItems((current) => removeWeekPlanItem(current, id));
    setStatus("Removed a note from the week.");
  }

  function download() {
    if (items.length === 0) return;
    const ics = buildWeekPlanIcs(items, new Date());
    const url = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "pond-week-plan.ics";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setStatus(
      `Saved pond-week-plan.ics with ${items.length} ${items.length === 1 ? "event" : "events"}.`,
    );
  }

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">A week from a list</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Paste one captured note per line and Pond spreads the lines across
          seven days. Move any note with its day picker, then download a
          single calendar file. Everything stays in this page — nothing is
          uploaded, stored or sent anywhere.
        </p>
      </div>
      <div className="grid divide-y divide-foreground/10 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <section aria-labelledby="pond-week-plan-lines" className="min-w-0 p-5 md:p-6">
          <div className="flex items-baseline gap-4">
            <span className="plastic-label text-foreground/55">01</span>
            <h3
              id="pond-week-plan-lines"
              className="font-sans text-body font-semibold tracking-tight"
            >
              Paste the list
            </h3>
          </div>
          {hydrated ? (
            <div className="mt-5">
              <label htmlFor="pond-week-plan-draft" className="plastic-label block">
                One note per line
              </label>
              <textarea
                id="pond-week-plan-draft"
                rows={7}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className={INPUT_CLASS}
              />
              <p className="m-0 mt-1 font-mono text-meta leading-relaxed text-foreground/50">
                The prefilled lines are local illustrative examples — nothing
                is stored or sent. Up to {WEEK_DAY_COUNT} lines load, one slot
                per day.
              </p>
              <button type="button" onClick={load} className={`${BUTTON_CLASS} mt-3`}>
                Load lines
              </button>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="pond-week-plan-week" className="min-w-0 p-5 md:p-6">
          <div className="flex items-baseline gap-4">
            <span className="plastic-label text-foreground/55">02</span>
            <h3
              id="pond-week-plan-week"
              className="font-sans text-body font-semibold tracking-tight"
            >
              Your week
            </h3>
          </div>
          {items.length === 0 ? (
            <p className="m-0 mt-5 font-sans text-body leading-relaxed text-foreground/70">
              Nothing planned yet. Load the list on the left — the sample
              lines work as they are — and each note lands on a day you can
              move.
            </p>
          ) : (
            <ul className="m-0 mt-5 list-none space-y-3 p-0">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 border border-foreground/10 p-3"
                >
                  <span className="min-w-0 flex-1 basis-48 font-sans text-small leading-relaxed text-foreground/85">
                    {item.text}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2">
                      <span className="plastic-label text-foreground/55">Day</span>
                      <select
                        value={item.dayOffset}
                        onChange={(event) =>
                          move(item.id, Number(event.target.value))
                        }
                        aria-label={`Day for “${item.text}”`}
                        className={SELECT_CLASS}
                      >
                        {DAY_OPTIONS.map((option) => (
                          <option key={option.offset} value={option.offset}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      aria-label={`Remove “${item.text}” from the week`}
                      className={BUTTON_CLASS}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section
        aria-labelledby="pond-week-plan-preview"
        className="border-t border-foreground/10 p-5 md:p-6"
      >
        <h3
          id="pond-week-plan-preview"
          className="plastic-label m-0 text-foreground/60"
        >
          The week at a glance
        </h3>
        <ol className="m-0 mt-4 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
          {days.map((dayItems, offset) => (
            <li key={offset} className="min-w-0 border border-foreground/10 p-3">
              <p className="plastic-label m-0 text-foreground/60">
                {dayLabel(offset)}
              </p>
              {dayItems.length === 0 ? (
                <p className="m-0 mt-2 font-mono text-meta leading-relaxed text-foreground/50">
                  Nothing planned.
                </p>
              ) : (
                <ul className="m-0 mt-2 list-none space-y-1 p-0">
                  {dayItems.map((item) => (
                    <li
                      key={item.id}
                      className="font-sans text-small leading-snug text-foreground/75"
                    >
                      {item.text}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p role="status" aria-live="polite" className={STATUS_CLASS}>
          {status}
        </p>
        {hydrated ? (
          <button
            type="button"
            onClick={download}
            disabled={items.length === 0}
            className={DOWNLOAD_BUTTON_CLASS}
          >
            Download .ics
          </button>
        ) : null}
      </div>
    </div>
  );
}
