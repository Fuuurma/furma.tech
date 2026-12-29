"use client";

import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useRun } from "@/components/peek/use-run";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

type Verdict = "waiting" | "approved" | "denied";

function Part({ file, depth, children }: { file: string; depth: number; children: ReactNode }) {
  return (
    <div className="stack__part" style={{ "--depth": depth } as React.CSSProperties}>
      <span className="stack__file" aria-hidden>{file}</span>
      {children}
    </div>
  );
}

export function StackScene() {
  const still = useStableReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const [auto, setAuto] = useState(true);
  const apart = choice ?? (still ? false : auto);
  const [verdict, setVerdict] = useState<Verdict>("waiting");
  const stop = useRun([[1700, () => setAuto(false)]], !still);

  return (
    <div className="stack">
      <div className={cn("stack__space", apart && "stack__space--apart")}>
        <Part file="trace.tsx" depth={3}>
          <ul className="stack__trace">
            <li data-done>Read the project</li>
            <li data-done>Write the fix</li>
            <li data-done={verdict === "approved" || undefined}>
              {verdict === "denied" ? "Stopped" : "Apply it"}
            </li>
          </ul>
        </Part>
        <Part file="code-diff.tsx" depth={2}>
          <pre className="stack__diff">
            <code>
              <span data-sign="-">const retries = 0;</span>
              <span data-sign="+">const retries = 3;</span>
            </code>
          </pre>
        </Part>
        <Part file="tool-call.tsx" depth={1}>
          <div className="stack__ask">
            {verdict === "waiting" ? (
              <>
                <span>Apply this change?</span>
                <button type="button" onClick={() => setVerdict("denied")}>Deny</button>
                <button type="button" data-main onClick={() => setVerdict("approved")}>Approve</button>
              </>
            ) : (
              <>
                <motion.span key={verdict} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
                  {verdict === "approved" ? "Applied." : "Nothing changed."}
                </motion.span>
                <button type="button" onClick={() => setVerdict("waiting")}>Undo</button>
              </>
            )}
          </div>
        </Part>
        <Part file="prompt-input.tsx" depth={0}>
          <div className="stack__prompt">
            <span>Ask the agent</span>
            <span aria-hidden>↵</span>
          </div>
        </Part>
      </div>
      <button
        type="button"
        className="peek-quiet"
        aria-pressed={apart}
        onClick={() => {
          stop();
          setChoice(!apart);
        }}
      >
        {apart ? "Put it together" : "Take it apart"}
      </button>
    </div>
  );
}
