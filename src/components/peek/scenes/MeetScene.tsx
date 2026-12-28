"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const STRANGERS = [
  { name: "Quiet Otter", tone: "mint", ask: "Pineapple on pizza?", yes: "Finally, a friend.", no: "We can still talk." },
  { name: "Late Comet", tone: "sun", ask: "Is a hot dog a sandwich?", yes: "Bold. I like it.", no: "Correct answer." },
  { name: "Tiny Volcano", tone: "sky", ask: "Beach over mountains?", yes: "See you there.", no: "Bring a jacket." },
] as const;

type Reply = "yes" | "no" | null;

function You({ happy }: { happy: boolean }) {
  return (
    <svg viewBox="25 14 192 152" className="meet__body" aria-hidden>
      <g transform="rotate(-8 110 110)">
        <path className="meet__skin meet__skin--coral" d="M35 86C35 39 74 21 126 24S212 54 206 103Q201 156 112 149L62 164L69 140Q35 125 35 86Z" />
        <path d={happy ? "M112 100Q132 134 154 100" : "M117 102Q132 126 150 102"} />
        <path className="meet__eyes" d="M116 75v8m36-8v8" />
      </g>
    </svg>
  );
}

function Stranger({ tone, happy }: { tone: string; happy: boolean }) {
  return (
    <svg viewBox="190 34 168 136" className="meet__body" aria-hidden>
      <g transform="rotate(8 270 100)">
        <path className={`meet__skin meet__skin--${tone}`} d="M198 102Q193 49 267 45Q345 40 347 103Q347 130 322 145L327 162L288 153Q205 158 198 102Z" />
        <path d={happy ? "M231 90q6-13 13 0m28 0q6-13 13 0M241 108q15 24 34 0" : "M237 84v7m41-7v7M245 112q11 10 26 0"} />
      </g>
    </svg>
  );
}

export function MeetScene() {
  const [turn, setTurn] = useState(0);
  const [reply, setReply] = useState<Reply>(null);
  const stranger = STRANGERS[turn % STRANGERS.length];

  return (
    <div className="meet">
      <div className="meet__pair">
        <motion.div
          className="meet__one"
          initial={{ x: "-60%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 90, damping: 14 }}
        >
          <motion.div animate={reply ? { y: [0, -18, 0] } : { y: 0 }} transition={{ duration: 0.5 }}>
            <You happy={reply !== null} />
          </motion.div>
          <span className="meet__name">You</span>
        </motion.div>
        <AnimatePresence mode="wait">
          <motion.div
            key={turn}
            className="meet__one"
            initial={{ x: "70%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "80%", opacity: 0, rotate: 14 }}
            transition={{ type: "spring", stiffness: 110, damping: 15 }}
          >
            <motion.div animate={reply ? { y: [0, -18, 0] } : { y: 0 }} transition={{ duration: 0.5, delay: 0.18 }}>
              <Stranger tone={stranger.tone} happy={reply !== null} />
            </motion.div>
            <span className="meet__name">{stranger.name}</span>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="meet__talk">
        <p className="meet__says" aria-live="polite">
          {reply ? stranger[reply] : stranger.ask}
        </p>
        <div className="meet__reply">
          {reply ? null : (
            <>
              <button type="button" onClick={() => setReply("yes")}>Yes</button>
              <button type="button" onClick={() => setReply("no")}>No</button>
            </>
          )}
          <button
            type="button"
            className="meet__leave"
            onClick={() => {
              setReply(null);
              setTurn((current) => current + 1);
            }}
          >
            {reply ? "Meet someone else" : "Leave"}
          </button>
        </div>
      </div>
      <p className="peek-note">A scripted stranger. The real ones come later.</p>
    </div>
  );
}
