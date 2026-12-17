"use client";

import { useState } from "react";
import {
  evaluateArrival,
  type ArrivalSource,
} from "@/lib/renfe-measurement";

const FEED_STATES: readonly { value: ArrivalSource; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "missing", label: "Missing" },
  { value: "unhealthy", label: "Unhealthy" },
];

const TIME_FIELD_CLASS =
  "plastic-field mt-2 w-full max-w-[200px] border border-foreground/25 bg-transparent px-3 py-2 font-mono text-body text-foreground disabled:opacity-50";

export function RenfeMeasurement() {
  const [scheduled, setScheduled] = useState("");
  const [observed, setObserved] = useState("");
  const [nextDay, setNextDay] = useState(false);
  const [source, setSource] = useState<ArrivalSource>("available");
  const observing = source === "available";
  const result = evaluateArrival({
    scheduled,
    observed,
    nextDayArrival: nextDay,
    source,
  });

  const reset = () => {
    setScheduled("");
    setObserved("");
    setNextDay(false);
    setSource("available");
  };

  return (
    <div className="[color-scheme:light] dark:[color-scheme:dark]">
      <p className="plastic-label">Local example</p>
      <p className="plastic-paragraph mt-4 max-w-[560px] text-foreground/80">
        Illustrative only — the times stay in this page&apos;s memory and
        nothing is sent anywhere. Both readings are local clock times compared
        as minutes: no timezone, and a day changes only if you say so.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="plastic-field-group">
          <label htmlFor="renfe-scheduled" className="plastic-label">
            Scheduled arrival
          </label>
          <input
            id="renfe-scheduled"
            type="time"
            step={60}
            value={scheduled}
            onChange={(event) => setScheduled(event.target.value)}
            className={TIME_FIELD_CLASS}
          />
        </div>
        <div className="plastic-field-group">
          <label htmlFor="renfe-observed" className="plastic-label">
            Observed arrival
          </label>
          <input
            id="renfe-observed"
            type="time"
            step={60}
            value={observed}
            disabled={!observing}
            onChange={(event) => setObserved(event.target.value)}
            className={TIME_FIELD_CLASS}
          />
        </div>
      </div>

      <label className="mt-6 flex items-center gap-3">
        <input
          type="checkbox"
          checked={nextDay}
          disabled={!observing}
          onChange={(event) => setNextDay(event.target.checked)}
          className="size-4 accent-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50"
        />
        <span className="font-mono text-small text-foreground/80">
          The observed arrival is on the next day
        </span>
      </label>
      <p className="mt-3 font-mono text-meta text-foreground/60">
        Assumption: both times are read on the same local day unless the
        next-day box is ticked — there is no date and no timezone in the
        comparison.
      </p>

      <fieldset className="mt-8 border-0 p-0">
        <legend className="plastic-label">Observation feed</legend>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
          {FEED_STATES.map((state) => (
            <label
              key={state.value}
              className="flex items-center gap-2 font-mono text-small text-foreground/80"
            >
              <input
                type="radio"
                name="renfe-observation"
                value={state.value}
                checked={source === state.value}
                onChange={() => setSource(state.value)}
                className="size-4 accent-foreground focus-visible:outline-2 focus-visible:outline-foreground"
              />
              {state.label}
            </label>
          ))}
        </div>
        <p className="mt-3 font-mono text-meta text-foreground/60">
          Missing means no observation arrived; unhealthy means the feed
          answered but failed validation. Either one withdraws the delay, it
          never invents a cancellation or a skipped stop.
        </p>
      </fieldset>

      <p
        role="status"
        aria-live="polite"
        className="plastic-paragraph mt-8 min-h-[1.6em] max-w-[560px] text-foreground"
      >
        {result.sentence}
      </p>

      <button
        type="button"
        onClick={reset}
        className="plastic-label mt-2 inline-flex min-h-[44px] cursor-pointer items-center px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
      >
        Reset the example
      </button>
    </div>
  );
}
