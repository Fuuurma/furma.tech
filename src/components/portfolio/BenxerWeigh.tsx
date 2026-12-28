"use client";

import { useState, useSyncExternalStore } from "react";
import {
  BENXER_AREAS,
  BENXER_MAX_WEIGHT,
  BENXER_START_WEIGHTS,
  rankBenxerModels,
  type BenxerWeights,
} from "@/lib/benxer-weights";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function BenxerWeigh() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [weights, setWeights] = useState<BenxerWeights>(BENXER_START_WEIGHTS);
  const ranking = rankBenxerModels(weights);
  const leader = ranking[0];

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Local, illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Three invented models with invented scores. Change what matters to you
          and watch the order change.
        </p>
      </div>
      <div className="grid gap-8 p-5 md:p-6 lg:grid-cols-2">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="plastic-label m-0 p-0 text-foreground/70">What matters</legend>
          {BENXER_AREAS.map((area) => (
            <label
              key={area.id}
              className="mt-3 grid min-h-[44px] grid-cols-[6.5rem_minmax(0,1fr)_1.5rem] items-center gap-4 font-mono text-meta text-foreground/80"
            >
              <span>{area.label}</span>
              <input
                type="range"
                min={0}
                max={BENXER_MAX_WEIGHT}
                step={1}
                value={weights[area.id]}
                disabled={!hydrated}
                onChange={(event) =>
                  setWeights((current) => ({
                    ...current,
                    [area.id]: Number(event.target.value),
                  }))
                }
                className="h-11 w-full min-w-0 cursor-pointer accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed"
              />
              <span className="text-right tabular-nums">{weights[area.id]}</span>
            </label>
          ))}
        </fieldset>
        <div className="min-w-0">
          <p role="status" aria-live="polite" className="plastic-label m-0 text-foreground/70">
            {leader ? `${leader.name} comes first` : "Give at least one area some weight"}
          </p>
          <ol className="m-0 mt-3 list-none p-0">
            {ranking.map((model) => (
              <li
                key={model.id}
                className="grid min-h-[44px] grid-cols-[6.5rem_minmax(0,1fr)_3rem] items-center gap-4 font-mono text-meta text-foreground/80"
              >
                <span>{model.name}</span>
                <span aria-hidden className="h-2 bg-foreground/10">
                  <span
                    className="block h-full bg-foreground transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: `${model.score}%` }}
                  />
                </span>
                <span className="text-right tabular-nums">{model.score.toFixed(1)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
