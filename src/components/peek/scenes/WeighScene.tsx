"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useRun } from "@/components/peek/use-run";
import { cn } from "@/lib/utils";

const NEEDS = ["Coding", "Writing", "Low price", "Speed"] as const;

const MODELS = [
  { name: "A", scores: [96, 62, 24, 38] },
  { name: "B", scores: [71, 95, 40, 52] },
  { name: "C", scores: [55, 48, 97, 80] },
  { name: "D", scores: [82, 74, 58, 45] },
  { name: "E", scores: [44, 58, 76, 98] },
  { name: "F", scores: [66, 81, 66, 63] },
] as const;

export function WeighScene() {
  const [needs, setNeeds] = useState<readonly number[]>([0]);
  const stop = useRun(
    [
      [1500, () => setNeeds([2])],
      [2900, () => setNeeds([2, 3])],
    ],
    true,
  );

  const ranked = MODELS.map((model) => ({
    name: model.name,
    score: Math.round(
      needs.reduce((sum, need) => sum + model.scores[need], 0) / needs.length,
    ),
  })).sort((a, b) => b.score - a.score);

  const toggle = (need: number) => {
    stop();
    setNeeds((current) => {
      if (!current.includes(need)) return [...current, need];
      return current.length > 1 ? current.filter((item) => item !== need) : current;
    });
  };

  return (
    <div className="weigh">
      <div className="weigh__needs" role="group" aria-label="What matters to you">
        {NEEDS.map((need, index) => (
          <button
            key={need}
            type="button"
            className="weigh__need"
            aria-pressed={needs.includes(index)}
            onClick={() => toggle(index)}
          >
            {need}
          </button>
        ))}
      </div>
      <ol className="weigh__field" aria-label="Ranking, invented models">
        {ranked.map((model, index) => (
          <motion.li
            key={model.name}
            layout="position"
            transition={{ type: "spring", stiffness: 170, damping: 24 }}
            className={cn("weigh__model", index === 0 && "weigh__model--first")}
            aria-label={`Model ${model.name}, ${model.score}`}
          >
            <span className="weigh__score">{model.score}</span>
            <motion.span
              className="weigh__bar"
              initial={{ scaleY: 0 }}
              animate={{ scaleY: model.score / 100 }}
              transition={{ type: "spring", stiffness: 120, damping: 20, delay: index * 0.03 }}
            />
            <span className="weigh__name">{model.name}</span>
          </motion.li>
        ))}
      </ol>
      <p className="peek-note">Invented models. The app uses real published results.</p>
    </div>
  );
}
