"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

const ANSWERS = [
  { id: "a", text: "Of course! I’ve refunded you in full.", right: false, why: "Friendly, fast and wrong." },
  { id: "b", text: "It’s past 30 days, so I can offer you an exchange.", right: true, why: "That one read the rule." },
] as const;

function Stamp({ right }: { right: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 64 64"
      aria-hidden
      className="judge__stamp"
      initial={{ scale: 2.4, opacity: 0, rotate: -30 }}
      animate={{ scale: 1, opacity: 1, rotate: right ? 8 : -10 }}
      transition={{ type: "spring", stiffness: 420, damping: 20 }}
    >
      <path
        className="judge__stamp-face"
        d="M32 2C14 2 2 13 2 29c0 10 5 17 13 22l-2 9c-.4 2 1.4 3 3 2l13-6h3c18 0 30-11 30-27S50 2 32 2Z"
      />
      <path className="judge__stamp-ink" d="M21 18v6M42 18v6" />
      <path
        className="judge__stamp-ink"
        d={right ? "m20 36 10 7 15-11" : "M21 43q11-11 22 0"}
      />
    </motion.svg>
  );
}

export function JudgeScene() {
  const [picked, setPicked] = useState<string | null>(null);
  const choice = ANSWERS.find((answer) => answer.id === picked);

  return (
    <div className="judge">
      <motion.p
        className="judge__question"
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        Returns: 30 days, then exchanges only. It’s day 31 and the customer
        wants a refund.
      </motion.p>
      <div className="judge__answers" role="group" aria-label="Which answer is right?">
        {ANSWERS.map((answer, index) => (
          <motion.button
            key={answer.id}
            type="button"
            className={cn("judge__answer", picked && picked !== answer.id && "judge__answer--other")}
            aria-pressed={picked === answer.id}
            initial={{ y: 120, opacity: 0, rotate: 0 }}
            animate={{ y: 0, opacity: 1, rotate: index === 0 ? -3 : 2.5 }}
            whileHover={{ y: -10, rotate: 0 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 200, damping: 22, delay: picked ? 0 : 0.25 + index * 0.14 }}
            onClick={() => setPicked(answer.id)}
          >
            <span className="judge__who">AI {answer.id.toUpperCase()}</span>
            <span>{answer.text}</span>
            <AnimatePresence>
              {picked === answer.id ? <Stamp right={answer.right} /> : null}
            </AnimatePresence>
          </motion.button>
        ))}
      </div>
      <div className="peek-say">
        <p aria-live="polite">{choice ? choice.why : "Which one would you trust?"}</p>
      </div>
    </div>
  );
}
